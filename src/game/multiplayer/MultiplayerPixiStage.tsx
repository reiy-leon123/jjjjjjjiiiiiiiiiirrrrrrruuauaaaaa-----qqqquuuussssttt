"use client";

import { Application, Graphics, Text } from "pixi.js";
import { useEffect, useRef, useState } from "react";
import { ChatMessageText } from "@/components/chat/ChatMessageText";
import type { HeroId, JlptLevel } from "@/db/schema";
import { resolveAssetUrl } from "@/lib/asset-url";
import {
  getHeroSpriteManifest,
  JLPT_STAGE_PALETTES,
  resolveHeroId,
} from "@/lib/assets";
import { getMultiplayerEmoteIconUrl } from "@/lib/chat-emotes";
import { getMultiplayerEmoteMeta } from "@/lib/mp-cosmetics";
import {
  resolveMultiplayerTickerPolicy,
  resolvePixiPerfProfile,
} from "@/lib/pixi-perf";
import {
  type MpEmoteEvent,
  type MpPlayerView,
  type MpRaidBossView,
  type MpVersusPlayerView,
  useMultiplayerStore,
} from "@/stores/useMultiplayerStore";
import {
  type LoadedPlayerFrames,
  loadGameAssets,
  loadPlayerOnlyAssets,
} from "../AssetLoader";
import {
  FloatingTextManager,
  MonsterEntity,
  PlayerEntity,
} from "../EntitySprite";
import { ParallaxController } from "../ParallaxController";

interface MultiplayerPixiStageProps {
  mode?: "coop" | "versus";
  jlptLevel: JlptLevel;
  bossSpritePath?: string;
  initialPlayers?: MpPlayerView[];
  myCharacterId?: string;
}

interface PartySlotVisual {
  characterId: string;
  heroId: HeroId;
  entity: PlayerEntity;
  nameLabel: Text;
}

export function MultiplayerPixiStage({
  mode = "coop",
  jlptLevel,
  bossSpritePath,
  myCharacterId,
}: MultiplayerPixiStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastAnchorsKeyRef = useRef("");
  const [stageWidth, setStageWidth] = useState(760);
  const [bubbleAnchors, setBubbleAnchors] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const boss = useMultiplayerStore((s) => s.boss);
  const activeEmotes = useMultiplayerStore((s) => s.activeEmotes);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const commitAnchors = (next: Record<string, { x: number; y: number }>) => {
      const key = Object.entries(next)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, pos]) => `${id}:${pos.x},${pos.y}`)
        .join("|");
      if (key === lastAnchorsKeyRef.current) return;
      lastAnchorsKeyRef.current = key;
      setBubbleAnchors(next);
    };

    let cancelled = false;
    let initialized = false;
    let unsubscribe = () => {};
    let resizeObserver: ResizeObserver | null = null;
    let removeVisibilityListener = () => {};
    const disposeFns: Array<() => void> = [];
    const app = new Application();
    const palette = JLPT_STAGE_PALETTES[jlptLevel];
    const perfProfile = resolvePixiPerfProfile();

    async function boot() {
      if (!container) return;
      const initOptions = {
        resizeTo: container,
        backgroundColor: palette.skyTop,
        antialias: perfProfile.antialias,
        autoDensity: true,
        resolution: perfProfile.resolution,
        preference: perfProfile.preference,
        powerPreference: perfProfile.powerPreference,
      };

      try {
        await app.init(initOptions);
      } catch {
        // Fallback tanpa powerPreference jika driver WebGL perangkat menolak opsi tersebut
        await app.init({
          resizeTo: container,
          backgroundColor: palette.skyTop,
          antialias: false,
          autoDensity: true,
          resolution: Math.min(perfProfile.resolution, 1),
          preference: "webgl",
        });
      }

      if (cancelled) {
        app.destroy(true, { children: true, texture: false });
        return;
      }

      initialized = true;
      app.ticker.maxFPS = perfProfile.idleMaxFPS;
      container.replaceChildren(app.canvas);

      const levelSlug = jlptLevel.toLowerCase();
      const effectiveBossPath =
        mode === "versus"
          ? null
          : bossSpritePath
            ? resolveAssetUrl(bossSpritePath)
            : null;

      const initStore = useMultiplayerStore.getState();
      const initialHeroes = new Set<HeroId>();
      const seedPlayers =
        mode === "versus" ? initStore.versusPlayers : initStore.players;
      for (const p of seedPlayers) {
        initialHeroes.add(resolveHeroId(p.heroId, p.gender));
      }
      const primaryHero: HeroId =
        initialHeroes.values().next().value ?? "kenji";

      const primaryAssets = await loadGameAssets(app, primaryHero, jlptLevel, {
        character: getHeroSpriteManifest(primaryHero),
        monsters: [],
        miniBosses: effectiveBossPath ? [effectiveBossPath] : [],
        captain: null,
        boss: effectiveBossPath,
        bosses: effectiveBossPath ? [effectiveBossPath] : [],
        backgrounds: {
          far: resolveAssetUrl(`/backgrounds/${levelSlug}/far.webp`),
          mid: resolveAssetUrl(`/backgrounds/${levelSlug}/mid.webp`),
          ground: resolveAssetUrl(`/backgrounds/${levelSlug}/ground.webp`),
        },
      });

      if (cancelled) {
        primaryAssets.disposeGenerated();
        app.destroy(true, { children: true, texture: false });
        return;
      }

      disposeFns.push(primaryAssets.disposeGenerated);

      const framesByHero: Partial<Record<HeroId, LoadedPlayerFrames>> = {
        [primaryHero]: primaryAssets.playerFrames,
      };
      const loadingHeroPromises = new Map<
        HeroId,
        Promise<LoadedPlayerFrames | null>
      >();

      const ensureHeroFrames = (
        heroId: HeroId,
        onReady: () => void,
      ): LoadedPlayerFrames => {
        const existing = framesByHero[heroId];
        if (existing) return existing;
        if (!loadingHeroPromises.has(heroId)) {
          const task = loadPlayerOnlyAssets(
            app,
            heroId,
            getHeroSpriteManifest(heroId),
          ).then((bundle) => {
            if (cancelled) {
              bundle.dispose();
              return null;
            }
            disposeFns.push(bundle.dispose);
            framesByHero[heroId] = bundle.frames;
            onReady();
            return bundle.frames;
          });
          loadingHeroPromises.set(heroId, task);
        }
        return primaryAssets.playerFrames;
      };

      // Muat paralel seluruh Hero tambahan yang sudah berada di room saat mount
      const extraHeroes = Array.from(initialHeroes).filter(
        (h) => h !== primaryHero,
      );
      if (extraHeroes.length > 0) {
        const extraBundles = await Promise.all(
          extraHeroes.map(async (heroId) => ({
            heroId,
            bundle: await loadPlayerOnlyAssets(
              app,
              heroId,
              getHeroSpriteManifest(heroId),
            ),
          })),
        );
        if (cancelled) {
          for (const item of extraBundles) item.bundle.dispose();
          for (const fn of disposeFns) fn();
          app.destroy(true, { children: true, texture: false });
          return;
        }
        for (const item of extraBundles) {
          disposeFns.push(item.bundle.dispose);
          framesByHero[item.heroId] = item.bundle.frames;
        }
      }

      const stageW = Math.max(320, app.screen.width);
      const stageH = Math.max(180, app.screen.height);

      const parallax = new ParallaxController(
        primaryAssets.parallaxTextures,
        stageW,
        stageH,
      );
      const floatingText = new FloatingTextManager();
      const partySlots = new Map<string, PartySlotVisual>();

      // --- Jalur Render 1v1 Versus Mirror ---
      if (mode === "versus") {
        app.stage.addChild(parallax.container, floatingText.container);
        let groundY = parallax.getGroundTopY(stageH);

        const syncVersusLayout = (players: MpVersusPlayerView[]) => {
          const w = Math.max(320, app.screen.width);
          const h = Math.max(180, app.screen.height);
          setStageWidth(Math.round(w));
          parallax.resize(w, h);
          groundY = parallax.getGroundTopY(h);

          const ordered = [...players].sort((a, b) => {
            if (a.characterId === myCharacterId) return -1;
            if (b.characterId === myCharacterId) return 1;
            return 0;
          });
          const activeIds = new Set(ordered.map((p) => p.characterId));
          for (const [id, slot] of partySlots.entries()) {
            if (!activeIds.has(id)) {
              app.stage.removeChild(slot.entity.container, slot.nameLabel);
              slot.nameLabel.destroy();
              partySlots.delete(id);
            }
          }

          const charH = Math.max(92, Math.min(132, h * 0.6));
          const nextAnchors: Record<string, { x: number; y: number }> = {};
          ordered.slice(0, 2).forEach((p, idx) => {
            let slot = partySlots.get(p.characterId);
            const targetHero = resolveHeroId(p.heroId, p.gender);
            const hasExactHeroFrames = Boolean(framesByHero[targetHero]);
            const resolvedFrames = ensureHeroFrames(targetHero, () => {
              syncVersusLayout(useMultiplayerStore.getState().versusPlayers);
            });
            const effectiveHeroId = hasExactHeroFrames
              ? targetHero
              : primaryHero;
            if (!slot || slot.heroId !== effectiveHeroId) {
              if (slot) {
                app.stage.removeChild(slot.entity.container, slot.nameLabel);
                slot.nameLabel.destroy();
              }
              const entity = new PlayerEntity(resolvedFrames, effectiveHeroId);
              const nameLabel = new Text({
                text: p.isShadow ? `影 · ${p.name}` : p.name,
                style: {
                  fontFamily: "Segoe UI, system-ui, sans-serif",
                  fontSize: 12,
                  fontWeight: "700",
                  fill: p.isShadow ? 0xc084fc : 0xf8fafc,
                  stroke: { color: 0x070914, width: 3 },
                },
              });
              nameLabel.anchor.set(0.5, 1);
              app.stage.addChild(entity.container, nameLabel);
              slot = {
                characterId: p.characterId,
                heroId: effectiveHeroId,
                entity,
                nameLabel,
              };
              partySlots.set(p.characterId, slot);
            }

            const isRight = idx === 1;
            const x = isRight
              ? Math.min(w - 76, w * 0.74)
              : Math.max(76, w * 0.26);
            slot.entity.setFacing(isRight ? -1 : 1);
            slot.entity.setOverdrive(p.overdrive);
            slot.entity.setSlashAuraColor(p.cosmetics.auraColorHex);
            slot.entity.setBasePosition(x, groundY, charH);
            slot.entity.container.alpha =
              p.hp <= 0 ? 0.35 : p.isShadow ? 0.88 : 1;
            slot.nameLabel.text = p.isShadow ? `影 · ${p.name}` : p.name;
            slot.nameLabel.x = x;
            slot.nameLabel.y = groundY - charH - 8;
            nextAnchors[p.characterId] = {
              x: Math.round(x),
              y: Math.round(groundY - charH - 22),
            };
          });

          commitAnchors(nextAnchors);
          app.stage.setChildIndex(
            floatingText.container,
            app.stage.children.length - 1,
          );
        };

        syncVersusLayout(useMultiplayerStore.getState().versusPlayers);
        resizeObserver = new ResizeObserver(() =>
          syncVersusLayout(useMultiplayerStore.getState().versusPlayers),
        );
        resizeObserver.observe(container);

        let lastCueSeq = useMultiplayerStore.getState().cueSeq;
        let shakeTimer = 0;

        const syncVersusTicker = () => {
          if (cancelled) return;
          let hasFx = shakeTimer > 0 || floatingText.hasActiveItems();
          if (!hasFx) {
            for (const slot of partySlots.values()) {
              if (slot.entity.hasActiveEffects()) {
                hasFx = true;
                break;
              }
            }
          }
          const decision = resolveMultiplayerTickerPolicy({
            hidden: typeof document !== "undefined" && document.hidden,
            hasActiveEffects: hasFx,
            profile: perfProfile,
          });
          if (app.ticker.maxFPS !== decision.maxFPS) {
            app.ticker.maxFPS = decision.maxFPS;
          }
          if (decision.running) {
            if (!app.ticker.started) app.ticker.start();
          } else if (app.ticker.started) {
            app.ticker.stop();
          }
        };

        const handleVersusStore = (
          state: ReturnType<typeof useMultiplayerStore.getState>,
        ) => {
          syncVersusLayout(state.versusPlayers);
          parallax.setBossAtmosphere(false);
          parallax.setRageAtmosphere(
            Boolean(state.versusActiveRound?.isSuddenDeath),
          );

          if (state.versusCue && state.versusCue.seq !== lastCueSeq) {
            lastCueSeq = state.versusCue.seq;
            const cue = state.versusCue;
            const centerX = Math.max(160, app.screen.width * 0.5);

            if (cue.clashType === "speed_clash") {
              shakeTimer = 0.36;
              floatingText.spawn(
                "SPEED CLASH!",
                centerX,
                groundY - 134,
                0xfbbf24,
                22,
              );
            } else if (cue.clashType === "simultaneous_clash") {
              shakeTimer = 0.32;
              floatingText.spawn(
                "BENTURAN SAMA!",
                centerX,
                groundY - 134,
                0x38bdf8,
                20,
              );
            } else if (cue.clashType === "sudden_death") {
              shakeTimer = 0.45;
              floatingText.spawn(
                "SUDDEN DEATH!",
                centerX,
                groundY - 136,
                0xf43f5e,
                24,
              );
            } else if (cue.suddenPressureApplied) {
              shakeTimer = 0.38;
              floatingText.spawn(
                "SUDDEN PRESSURE -10!",
                centerX,
                groundY - 132,
                0xf43f5e,
                19,
              );
            } else if (cue.clashType === "double_miss") {
              floatingText.spawn(
                "DOUBLE MISS",
                centerX,
                groundY - 122,
                0x94a3b8,
                18,
              );
            }

            for (const out of cue.outcomes) {
              const slot = partySlots.get(out.characterId);
              if (!slot) continue;
              if (out.damageDealt > 0) {
                slot.entity.playAttack(out.isCritical);
              }
              if (out.damageTaken > 0) {
                slot.entity.playHurt();
                floatingText.spawn(
                  out.overdriveApplied
                    ? `-${out.damageTaken} OD!`
                    : `-${out.damageTaken}`,
                  slot.entity.container.x,
                  groundY - 102,
                  out.isCritical ? 0xfbbf24 : 0xf43f5e,
                  20,
                );
              }
              if (
                out.role === "attacker" &&
                out.speedTier === "kilat" &&
                out.damageDealt > 0
              ) {
                floatingText.spawn(
                  "KILAT CRIT!",
                  slot.entity.container.x,
                  groundY - 124,
                  0xfbbf24,
                  16,
                );
              }
              if (out.role === "parry") {
                floatingText.spawn(
                  "PARRY!",
                  slot.entity.container.x,
                  groundY - 124,
                  0x38bdf8,
                  16,
                );
              }
            }
          }

          syncVersusTicker();
        };

        unsubscribe = useMultiplayerStore.subscribe(handleVersusStore);
        handleVersusStore(useMultiplayerStore.getState());

        const onVersusVis = () => syncVersusTicker();
        document.addEventListener("visibilitychange", onVersusVis);
        removeVisibilityListener = () => {
          document.removeEventListener("visibilitychange", onVersusVis);
        };

        app.ticker.add((ticker) => {
          const deltaSec = Math.min(0.05, ticker.deltaMS / 1000);
          parallax.update(ticker.deltaTime, false);
          for (const slot of partySlots.values()) {
            slot.entity.update(deltaSec, "idle");
          }
          floatingText.update(deltaSec);

          if (shakeTimer > 0) {
            shakeTimer -= deltaSec;
            const intensity = Math.min(10, shakeTimer * 18);
            app.stage.x = (Math.random() - 0.5) * intensity * 2;
            app.stage.y = (Math.random() - 0.5) * intensity * 1.4;
          } else {
            app.stage.x = 0;
            app.stage.y = 0;
          }
          syncVersusTicker();
        });
        syncVersusTicker();
        return;
      }

      // --- Jalur Render Co-op Boss Raid ---
      const bossEntity = new MonsterEntity(
        primaryAssets.monsterFrames,
        primaryAssets.bossFramesList,
        primaryAssets.miniBossFrames,
        primaryAssets.captainFrames,
      );
      const shieldDome = new Graphics();
      shieldDome.circle(0, -84, 88).fill({ color: 0x38bdf8, alpha: 0.14 });
      shieldDome.circle(0, -84, 88).stroke({
        color: 0x7dd3fc,
        width: 3,
        alpha: 0.72,
      });
      shieldDome.visible = false;

      app.stage.addChild(
        parallax.container,
        bossEntity.container,
        shieldDome,
        floatingText.container,
      );

      let groundY = parallax.getGroundTopY(stageH);
      let bossX = Math.min(stageW - 96, stageW * 0.77);

      const syncPartyVisuals = (players: MpPlayerView[]) => {
        const w = Math.max(320, app.screen.width);
        const h = Math.max(180, app.screen.height);
        setStageWidth(Math.round(w));
        groundY = parallax.getGroundTopY(h);
        const activeIds = new Set(players.map((p) => p.characterId));

        for (const [id, slot] of partySlots.entries()) {
          if (!activeIds.has(id)) {
            app.stage.removeChild(slot.entity.container, slot.nameLabel);
            slot.nameLabel.destroy();
            partySlots.delete(id);
          }
        }

        const charH = Math.max(82, Math.min(118, h * 0.54));
        const maxSpan = Math.min(w * 0.44, 340);
        const stepX = players.length > 1 ? maxSpan / (players.length - 1) : 0;
        const startX = Math.max(66, Math.min(110, w * 0.1));
        const nextAnchors: Record<string, { x: number; y: number }> = {};

        players.forEach((p, idx) => {
          let slot = partySlots.get(p.characterId);
          const targetHero = resolveHeroId(p.heroId, p.gender);
          const hasExactHeroFrames = Boolean(framesByHero[targetHero]);
          const resolvedFrames = ensureHeroFrames(targetHero, () => {
            syncPartyVisuals(useMultiplayerStore.getState().players);
          });
          const effectiveHeroId = hasExactHeroFrames ? targetHero : primaryHero;
          if (!slot || slot.heroId !== effectiveHeroId) {
            if (slot) {
              app.stage.removeChild(slot.entity.container, slot.nameLabel);
              slot.nameLabel.destroy();
            }
            const entity = new PlayerEntity(resolvedFrames, effectiveHeroId);
            const nameLabel = new Text({
              text: p.name,
              style: {
                fontFamily: "Segoe UI, system-ui, sans-serif",
                fontSize: 11,
                fontWeight: "700",
                fill: 0xf8fafc,
                stroke: { color: 0x070914, width: 3 },
              },
            });
            nameLabel.anchor.set(0.5, 1);
            app.stage.addChild(entity.container, nameLabel);
            slot = {
              characterId: p.characterId,
              heroId: effectiveHeroId,
              entity,
              nameLabel,
            };
            partySlots.set(p.characterId, slot);
          }

          const x =
            players.length === 1
              ? Math.max(100, w * 0.24)
              : startX + idx * Math.min(92, stepX);
          const staggerY = (idx % 2) * 4;
          slot.entity.setSlashAuraColor(p.cosmetics.auraColorHex);
          slot.entity.setBasePosition(x, groundY + staggerY, charH);
          slot.entity.container.alpha = p.dropped ? 0.25 : p.hp <= 0 ? 0.5 : 1;
          slot.nameLabel.text =
            p.hp <= 0 && !p.dropped ? `♥ ${p.name}` : p.name;
          slot.nameLabel.x = x;
          slot.nameLabel.y = groundY + staggerY - charH - 6;
          nextAnchors[p.characterId] = {
            x: Math.round(x),
            y: Math.round(groundY + staggerY - charH - 20),
          };
        });

        commitAnchors(nextAnchors);
        // Pastikan floatingText selalu di paling atas
        app.stage.setChildIndex(
          floatingText.container,
          app.stage.children.length - 1,
        );
      };

      const syncBossLayout = () => {
        const w = Math.max(320, app.screen.width);
        const h = Math.max(180, app.screen.height);
        parallax.resize(w, h);
        groundY = parallax.getGroundTopY(h);
        bossX = Math.min(w - 94, Math.max(w * 0.72, 240));
        const bossH = Math.max(96, Math.min(134, h * 0.58));
        bossEntity.setLayout(w, bossX, groundY, bossH);
        shieldDome.x = bossX;
        shieldDome.y = groundY;
        syncPartyVisuals(useMultiplayerStore.getState().players);
      };

      const initialBossTier =
        useMultiplayerStore.getState().boss?.tier === "mini_boss"
          ? "mini_boss"
          : "mega_boss";
      bossEntity.spawnByTier(initialBossTier, 0);
      syncBossLayout();

      resizeObserver = new ResizeObserver(syncBossLayout);
      resizeObserver.observe(container);

      let lastCueSeq = useMultiplayerStore.getState().cueSeq;
      let shakeTimer = 0;

      const syncCoopTicker = () => {
        if (cancelled) return;
        let hasFx =
          shakeTimer > 0 ||
          bossEntity.hasActiveEffects() ||
          floatingText.hasActiveItems();
        if (!hasFx) {
          for (const slot of partySlots.values()) {
            if (slot.entity.hasActiveEffects()) {
              hasFx = true;
              break;
            }
          }
        }
        const decision = resolveMultiplayerTickerPolicy({
          hidden: typeof document !== "undefined" && document.hidden,
          hasActiveEffects: hasFx,
          profile: perfProfile,
        });
        if (app.ticker.maxFPS !== decision.maxFPS) {
          app.ticker.maxFPS = decision.maxFPS;
        }
        if (decision.running) {
          if (!app.ticker.started) app.ticker.start();
        } else if (app.ticker.started) {
          app.ticker.stop();
        }
      };

      const handleStore = (
        state: ReturnType<typeof useMultiplayerStore.getState>,
      ) => {
        syncPartyVisuals(state.players);
        const currentBoss: MpRaidBossView | null = state.boss;
        const isEnraged = Boolean(currentBoss?.enraged);
        const hasShield = (currentBoss?.shieldRoundsLeft ?? 0) > 0;
        bossEntity.setRageMode(isEnraged);
        parallax.setRageAtmosphere(isEnraged);
        parallax.setBossAtmosphere(true);
        shieldDome.visible = hasShield && (currentBoss?.hp ?? 0) > 0;

        if (state.roomPhase === "MATCH_ENDED" && (currentBoss?.hp ?? 1) <= 0) {
          bossEntity.playDefeat();
        }

        if (state.combatCue && state.combatCue.seq !== lastCueSeq) {
          lastCueSeq = state.combatCue.seq;
          const cue = state.combatCue;
          if (cue.kind === "all_out_slash") {
            shakeTimer = 0.48;
            floatingText.spawn(
              "ALL-OUT SLASH +35%!",
              stageW * 0.5,
              groundY - 122,
              0xfbbf24,
              24,
            );
          } else if (cue.kind === "shield_break") {
            shakeTimer = 0.52;
            floatingText.spawn(
              "SHIELD PECAH!",
              bossX,
              groundY - 134,
              0x38bdf8,
              22,
            );
          } else if (cue.kind === "enrage") {
            shakeTimer = 0.44;
            floatingText.spawn(
              "BOSS ENRAGE!",
              bossX,
              groundY - 132,
              0xf43f5e,
              22,
            );
          } else if (cue.kind === "team_heal") {
            floatingText.spawn(
              cue.label ?? "+25 HP TIM!",
              stageW * 0.3,
              groundY - 118,
              0x34d399,
              20,
            );
          } else if (cue.kind === "time_extend") {
            floatingText.spawn(
              cue.label ?? "+3 DETIK!",
              stageW * 0.5,
              groundY - 118,
              0x38bdf8,
              20,
            );
          } else if (cue.kind === "wave_transition") {
            shakeTimer = 0.5;
            floatingText.spawn(
              cue.label ?? "WAVE 2 · MEGA BOSS!",
              stageW * 0.5,
              groundY - 130,
              0xfbbf24,
              22,
            );
          } else if (cue.kind === "boss_discount" && cue.label) {
            floatingText.spawn(
              "-25% HP BOSS",
              bossX,
              groundY - 120,
              0xfbbf24,
              18,
            );
          }

          if (cue.outcomes) {
            let bossWasHit = false;
            let bossAttacked = false;
            for (const out of cue.outcomes) {
              const slot = partySlots.get(out.characterId);
              if (!slot) continue;
              if (out.isCorrect && out.damageDealt > 0) {
                bossWasHit = true;
                slot.entity.playAttack(out.isCritical);
                floatingText.spawn(
                  out.isCritical
                    ? `CRIT -${out.damageDealt}!`
                    : `-${out.damageDealt}`,
                  bossX + (Math.random() - 0.5) * 32,
                  groundY - 96 - Math.random() * 24,
                  out.isCritical ? 0xfbbf24 : 0xf8fafc,
                  out.isCritical ? 21 : 17,
                );
              } else if (out.damageTaken > 0) {
                bossAttacked = true;
                slot.entity.playHurt();
                floatingText.spawn(
                  `-${out.damageTaken}`,
                  slot.entity.container.x,
                  groundY - 92,
                  0xf43f5e,
                  18,
                );
              } else if (out.revived) {
                floatingText.spawn(
                  "BANGKIT!",
                  slot.entity.container.x,
                  groundY - 108,
                  0x34d399,
                  19,
                );
              }
            }
            if (bossWasHit) {
              bossEntity.playHurt(
                cue.kind === "all_out_slash" || cue.kind === "shield_break",
              );
              shakeTimer = Math.max(shakeTimer, 0.24);
            }
            if (bossAttacked) {
              bossEntity.playAttack();
              shakeTimer = Math.max(shakeTimer, 0.2);
            }
          }
        }

        syncCoopTicker();
      };

      unsubscribe = useMultiplayerStore.subscribe(handleStore);
      handleStore(useMultiplayerStore.getState());

      const onCoopVis = () => syncCoopTicker();
      document.addEventListener("visibilitychange", onCoopVis);
      removeVisibilityListener = () => {
        document.removeEventListener("visibilitychange", onCoopVis);
      };

      app.ticker.add((ticker) => {
        const deltaSec = Math.min(0.05, ticker.deltaMS / 1000);
        parallax.update(ticker.deltaTime, false);
        for (const slot of partySlots.values()) {
          slot.entity.update(deltaSec, "idle");
        }
        bossEntity.update(deltaSec);
        floatingText.update(deltaSec);

        if (shieldDome.visible) {
          shieldDome.alpha = 0.72 + Math.sin(performance.now() * 0.006) * 0.22;
        }

        if (shakeTimer > 0) {
          shakeTimer -= deltaSec;
          const intensity = Math.min(12, shakeTimer * 18);
          app.stage.x = (Math.random() - 0.5) * intensity * 2;
          app.stage.y = (Math.random() - 0.5) * intensity * 1.4;
        } else {
          app.stage.x = 0;
          app.stage.y = 0;
        }
        syncCoopTicker();
      });
      syncCoopTicker();
    }

    void boot();

    return () => {
      cancelled = true;
      removeVisibilityListener();
      unsubscribe();
      resizeObserver?.disconnect();
      if (initialized) {
        app.destroy(true, { children: true, texture: false });
        for (const fn of disposeFns) fn();
      }
    };
  }, [mode, jlptLevel, bossSpritePath, myCharacterId]);

  const bossHpPct =
    boss && boss.maxHp > 0
      ? Math.max(0, Math.round((boss.hp / boss.maxHp) * 100))
      : 100;

  const latestEmoteByChar = new Map<
    string,
    { emote: MpEmoteEvent; order: number }
  >();
  activeEmotes.forEach((em, order) => {
    latestEmoteByChar.set(em.characterId, { emote: em, order });
  });
  const orderedEmoteBubbles = Array.from(latestEmoteByChar.entries()).sort(
    (a, b) => a[1].emote.sentAt - b[1].emote.sentAt || a[1].order - b[1].order,
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-night-950 shadow-2xl shadow-black/50">
      <div
        ref={containerRef}
        role="img"
        className="h-[195px] w-full sm:h-[235px]"
        aria-label={
          mode === "versus"
            ? `Arena Duel 1v1 zona JLPT ${jlptLevel}`
            : `Arena Co-op Boss Raid zona JLPT ${jlptLevel}`
        }
      />

      {/* Overlay Speech Bubble Chat & Emote di atas nama karakter (clamped ke lebar kanvas) */}
      {orderedEmoteBubbles.length > 0 ? (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {orderedEmoteBubbles.map(([charId, { emote }], idx) => {
            const anchor = bubbleAnchors[charId];
            if (!anchor) return null;
            const isChatBubble =
              emote.source === "chat" && Boolean(emote.chatText);
            const halfW = isChatBubble ? 100 : 74;
            const clampedLeft = Math.max(
              halfW + 8,
              Math.min(stageWidth - halfW - 8, anchor.x),
            );
            const tailShift = Math.max(
              -halfW + 16,
              Math.min(halfW - 16, anchor.x - clampedLeft),
            );
            const iconUrl =
              emote.iconUrl ?? getMultiplayerEmoteIconUrl(emote.emoteId);
            const label =
              emote.label ??
              getMultiplayerEmoteMeta(emote.emoteId)?.text ??
              (emote.source === "chat" ? null : emote.emoteId);
            return (
              <div
                key={emote.id ?? `${charId}-${emote.sentAt}`}
                style={{
                  left: clampedLeft,
                  top: Math.max(54, anchor.y),
                  transform: "translate(-50%, -100%)",
                  zIndex: 10 + idx,
                }}
                className={`absolute flex items-center gap-1 rounded-2xl border border-gold-400/75 bg-night-950/95 px-2.5 py-1.5 text-[11px] font-bold text-gold-100 shadow-lg shadow-black/75 ${
                  isChatBubble ? "max-w-[200px]" : "max-w-[148px]"
                }`}
              >
                {isChatBubble && emote.chatText ? (
                  <span className="line-clamp-2 break-words leading-snug font-semibold">
                    <ChatMessageText text={emote.chatText} iconSize="sm" />
                  </span>
                ) : (
                  <>
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={label ?? "Emote"}
                        width={24}
                        height={24}
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                    ) : emote.unicode ? (
                      <span className="text-base leading-none">
                        {emote.unicode}
                      </span>
                    ) : null}
                    {label ? <span className="truncate">{label}</span> : null}
                  </>
                )}
                <span
                  aria-hidden="true"
                  style={{ left: `calc(50% + ${tailShift}px)` }}
                  className="absolute -bottom-1.5 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-r border-b border-gold-400/75 bg-night-950/95"
                />
              </div>
            );
          })}
        </div>
      ) : null}

      {mode === "coop" && boss ? (
        <div
          className={`pointer-events-none absolute top-3 right-3 w-56 rounded-xl border bg-night-950/92 p-2.5 sm:w-68 ${
            boss.enraged
              ? "border-rose-400 shadow-lg shadow-rose-700/40"
              : boss.tier === "mini_boss"
                ? "border-amber-400/70 shadow-lg shadow-amber-950/40"
                : "border-gold-400/60"
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`truncate font-bold ${
                boss.tier === "mini_boss" ? "text-amber-300" : "text-gold-400"
              }`}
            >
              {boss.enraged
                ? `暴走 · ${boss.name}`
                : boss.tier === "mini_boss"
                  ? `MINI-BOSS · ${boss.name}`
                  : boss.name}
            </span>
            <span className="font-mono text-[11px] text-rose-200">
              {boss.hp}/{boss.maxHp}
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px]">
            <span className="font-jp text-slate-400">{boss.jpTitle}</span>
            <div className="flex items-center gap-1">
              {(boss.totalWaves ?? 1) > 1 ? (
                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-bold text-amber-200 uppercase">
                  Wave {boss.waveNumber ?? 1}/{boss.totalWaves}
                </span>
              ) : null}
              {boss.shieldRoundsLeft > 0 ? (
                <span className="rounded bg-sky-500/80 px-1.5 py-0.5 font-bold text-white uppercase">
                  Shield {boss.shieldRoundsLeft}
                </span>
              ) : null}
              {boss.enraged ? (
                <span className="animate-pulse rounded bg-rose-600/85 px-1.5 py-0.5 font-bold text-white uppercase">
                  Enrage
                </span>
              ) : null}
            </div>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                boss.tier === "mini_boss"
                  ? "bg-gradient-to-r from-amber-600 to-orange-400"
                  : "bg-gradient-to-r from-crimson-600 via-rose-500 to-gold-400"
              }`}
              style={{ width: `${bossHpPct}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
