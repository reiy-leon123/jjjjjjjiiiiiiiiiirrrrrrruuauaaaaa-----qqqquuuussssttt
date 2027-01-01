"use client";

import { Application, Sprite } from "pixi.js";
import { useEffect, useRef } from "react";
import type { CharacterGender, HeroId, JlptLevel } from "@/db/schema";
import { JLPT_STAGE_PALETTES, resolveHeroId } from "@/lib/assets";
import {
  getMonsterForEncounter,
  getStageEnderForStage,
  isBossCheckpointSegment,
} from "@/lib/combat";
import {
  resolveAdventureTickerPolicy,
  resolvePixiPerfProfile,
} from "@/lib/pixi-perf";
import type { AdventureAssetManifest } from "@/lib/sprite-manifest";
import { useGameStore } from "@/stores/useGameStore";
import { loadGameAssets } from "./AssetLoader";
import {
  FloatingTextManager,
  MonsterEntity,
  PlayerEntity,
} from "./EntitySprite";
import { ParallaxController } from "./ParallaxController";

function StageStatusBadge() {
  const phase = useGameStore((s) => s.phase);
  const isPaused = useGameStore((s) => s.isPaused);
  const pausedByTabHidden = useGameStore((s) => s.pausedByTabHidden);
  const distanceProgress = useGameStore((s) => s.distanceProgress);

  return (
    <span className="rounded-full border border-slate-700/80 bg-night-950/92 px-3 py-1 text-[11px] font-bold tracking-wide text-slate-200 uppercase">
      {isPaused
        ? pausedByTabHidden
          ? "Dijeda (Keluar Tab)"
          : "Dijeda"
        : phase === "EXPLORING"
          ? `Menjelajah · ${distanceProgress}%`
          : phase === "ENCOUNTER"
            ? "Monster Muncul!"
            : phase === "COMBAT_TURN"
              ? "Pertarungan Kuis"
              : phase === "VICTORY_ENCOUNTER"
                ? "Menang!"
                : phase === "SHORTCUT_GATE"
                  ? "Gerbang Jalan Pintas"
                  : phase === "CHECKPOINT_REACHED"
                    ? "Checkpoint Tercapai"
                    : phase === "STAGE_CLEAR"
                      ? "Stage Selesai!"
                      : "Tumbang"}
    </span>
  );
}

interface PixiStageProps {
  jlptLevel: JlptLevel;
  heroId?: HeroId;
  gender: CharacterGender;
  manifest: AdventureAssetManifest;
  slashAuraColor?: string | null;
}

export function PixiStage({
  jlptLevel,
  heroId,
  gender,
  manifest,
  slashAuraColor = null,
}: PixiStageProps) {
  const effectiveHeroId = resolveHeroId(heroId, gender);
  const containerRef = useRef<HTMLDivElement>(null);
  const slashAuraRef = useRef<string | null>(slashAuraColor);
  const playerEntityRef = useRef<PlayerEntity | null>(null);
  slashAuraRef.current = slashAuraColor;

  useEffect(() => {
    playerEntityRef.current?.setSlashAuraColor(slashAuraColor);
  }, [slashAuraColor]);
  const currentMonster = useGameStore((s) => s.currentMonster);
  const bossRageActive = useGameStore((s) => s.bossRageActive);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let initialized = false;
    let unsubscribe = () => {};
    let resizeObserver: ResizeObserver | null = null;
    let disposeGenerated = () => {};
    let removeVisibilityListener = () => {};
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
      app.ticker.maxFPS = perfProfile.activeMaxFPS;
      container.replaceChildren(app.canvas);

      const assets = await loadGameAssets(
        app,
        effectiveHeroId,
        jlptLevel,
        manifest,
        {
          lazyMonsters: true,
        },
      );
      if (cancelled) {
        assets.disposeGenerated();
        app.destroy(true, { children: true, texture: false });
        return;
      }
      disposeGenerated = assets.disposeGenerated;

      const stageW = Math.max(320, app.screen.width);
      const stageH = Math.max(180, app.screen.height);

      const parallax = new ParallaxController(
        assets.parallaxTextures,
        stageW,
        stageH,
      );
      const toriiSprite = new Sprite(assets.toriiTexture);
      toriiSprite.anchor.set(0.5, 1);
      toriiSprite.visible = false;

      const shrineSprite = new Sprite(assets.shrineTexture);
      shrineSprite.anchor.set(0.5, 1);
      shrineSprite.visible = false;

      const player = new PlayerEntity(assets.playerFrames, effectiveHeroId);
      player.setSlashAuraColor(slashAuraRef.current);
      playerEntityRef.current = player;
      const monster = new MonsterEntity(
        assets.monsterFrames,
        assets.bossFramesList,
        assets.miniBossFrames,
        assets.captainFrames,
      );
      const floatingText = new FloatingTextManager();

      app.stage.addChild(
        parallax.container,
        toriiSprite,
        shrineSprite,
        player.container,
        monster.container,
        floatingText.container,
      );

      let playerX = Math.max(92, stageW * 0.22);
      let monsterX = Math.min(stageW - 92, stageW * 0.74);
      let groundY = parallax.getGroundTopY(stageH);
      const floatY = (offset: number) => Math.max(34, groundY - offset);

      const syncLayout = () => {
        const w = Math.max(320, app.screen.width);
        const h = Math.max(180, app.screen.height);
        parallax.resize(w, h);
        groundY = parallax.getGroundTopY(h);
        playerX = Math.max(88, Math.min(240, w * 0.22));
        monsterX = Math.min(w - 88, Math.max(w * 0.68, playerX + 180));
        const charH = Math.max(96, Math.min(138, h * 0.62));
        const monsterH = Math.max(88, Math.min(126, h * 0.56));
        player.setBasePosition(playerX, groundY, charH);
        monster.setLayout(w, monsterX, groundY, monsterH);

        toriiSprite.x = monsterX - 18;
        toriiSprite.y = groundY + 4;
        shrineSprite.x = monsterX - 10;
        shrineSprite.y = groundY + 4;
      };
      syncLayout();

      resizeObserver = new ResizeObserver(syncLayout);
      resizeObserver.observe(container);

      let internalDistance = useGameStore.getState().distanceProgress;
      let lastBroadcastDistance = Math.floor(internalDistance);
      let lastPhase = useGameStore.getState().phase;
      let lastCueSeq = useGameStore.getState().cueSeq;
      let shakeTimer = 0;
      let hitstopTimer = 0;
      let monsterLoadSeq = 0;

      const hasPendingEffects = () =>
        shakeTimer > 0 ||
        hitstopTimer > 0 ||
        player.hasActiveEffects() ||
        monster.hasActiveEffects() ||
        floatingText.hasActiveItems();

      const syncTickerState = (renderSnapshotIfStopping = false) => {
        if (cancelled) return;
        const st = useGameStore.getState();
        const decision = resolveAdventureTickerPolicy({
          hidden: typeof document !== "undefined" && document.hidden,
          isPaused: st.isPaused,
          phase: st.phase,
          hasActiveEffects: hasPendingEffects(),
          profile: perfProfile,
        });

        if (app.ticker.maxFPS !== decision.maxFPS) {
          app.ticker.maxFPS = decision.maxFPS;
        }

        if (decision.running) {
          if (!app.ticker.started) {
            app.ticker.start();
          }
        } else if (app.ticker.started) {
          if (renderSnapshotIfStopping) {
            app.renderer.render(app.stage);
          }
          app.ticker.stop();
        }
      };

      const handleStoreChange = (
        state: ReturnType<typeof useGameStore.getState>,
      ) => {
        monster.setRageMode(state.bossRageActive);
        parallax.setRageAtmosphere(state.bossRageActive);

        if (Math.abs(state.distanceProgress - internalDistance) > 4) {
          internalDistance = state.distanceProgress;
          lastBroadcastDistance = Math.floor(internalDistance);
        }

        if (state.phase !== lastPhase) {
          lastPhase = state.phase;
          if (state.phase === "EXPLORING") {
            monsterLoadSeq += 1;
            toriiSprite.visible = false;
            shrineSprite.visible = false;
            monster.hideImmediate();
            assets.releaseActiveMonster();
            parallax.setBossAtmosphere(false);
          } else if (state.phase === "ENCOUNTER") {
            toriiSprite.visible = false;
            shrineSprite.visible = false;
            const current = state.currentMonster;
            const tier = current?.tier ?? "normal";
            const spriteIdx =
              current?.spriteIndex ??
              state.currentCheckpoint + state.encounterIndex;
            const isAtmosphereBoss =
              tier === "mega_boss" || tier === "mini_boss";
            parallax.setBossAtmosphere(isAtmosphereBoss);
            const seq = ++monsterLoadSeq;
            void assets.loadMonsterForTier(tier, spriteIdx).then((frames) => {
              if (cancelled || seq !== monsterLoadSeq) return;
              monster.spawnWithFrames(tier, frames);
              syncTickerState();
            });
            if (current?.isAmbush) {
              shakeTimer = 0.28;
              floatingText.spawn(
                "JEBAKAN! MINI-BOSS!",
                monsterX,
                floatY(126),
                0xfb923c,
                20,
              );
            } else if (tier === "mega_boss") {
              shakeTimer = 0.32;
              floatingText.spawn(
                "MEGA BOSS MUNCUL!",
                monsterX,
                floatY(128),
                0xfbbf24,
                22,
              );
            } else if (tier === "mini_boss") {
              shakeTimer = 0.22;
              floatingText.spawn(
                "MINI-BOSS MUNCUL!",
                monsterX,
                floatY(122),
                0xfb923c,
                20,
              );
            } else if (tier === "captain") {
              shakeTimer = 0.16;
              floatingText.spawn(
                "CAPTAIN MUNCUL!",
                monsterX,
                floatY(120),
                0x38bdf8,
                20,
              );
            }
          } else if (state.phase === "SHORTCUT_GATE") {
            monsterLoadSeq += 1;
            shrineSprite.visible = false;
            monster.hideImmediate();
            assets.releaseActiveMonster();
            parallax.setBossAtmosphere(false);
            toriiSprite.visible = true;
          } else if (state.phase === "CHECKPOINT_REACHED") {
            monsterLoadSeq += 1;
            toriiSprite.visible = false;
            monster.hideImmediate();
            assets.releaseActiveMonster();
            parallax.setBossAtmosphere(false);
            shrineSprite.visible = true;
            floatingText.spawn(
              "CHECKPOINT!",
              monsterX - 12,
              floatY(108),
              0xfbbf24,
              20,
            );
          } else if (state.phase === "STAGE_CLEAR") {
            monsterLoadSeq += 1;
            toriiSprite.visible = false;
            monster.hideImmediate();
            assets.releaseActiveMonster();
            parallax.setBossAtmosphere(false);
            shrineSprite.visible = true;
            floatingText.spawn(
              "STAGE CLEAR!",
              stageW * 0.5,
              floatY(118),
              0xfbbf24,
              26,
            );
          } else if (state.phase === "GAME_OVER") {
            player.playHurt();
            floatingText.spawn("HP HABIS!", playerX, floatY(118), 0xf43f5e, 24);
          }
        }

        if (state.combatCue && state.combatCue.seq !== lastCueSeq) {
          lastCueSeq = state.combatCue.seq;
          const cue = state.combatCue;
          const isBoss = Boolean(state.currentMonster?.isBoss);
          if (cue.kind === "player_attack") {
            player.playAttack(false);
            monster.playHurt(false);
            shakeTimer = isBoss ? 0.22 : 0.14;
            floatingText.spawn(
              `-${cue.value ?? 0}`,
              monsterX,
              floatY(isBoss ? 116 : 96),
              0xf8fafc,
              22,
            );
          } else if (cue.kind === "player_crit") {
            player.playAttack(true);
            monster.playHurt(true);
            shakeTimer = isBoss ? 0.42 : 0.28;
            floatingText.spawn(
              `CRIT -${cue.value ?? 0}!`,
              monsterX,
              floatY(isBoss ? 124 : 108),
              0xfbbf24,
              24,
            );
          } else if (cue.kind === "player_skill") {
            player.playSkill(effectiveHeroId);
            monster.playHurt(true);
            hitstopTimer = effectiveHeroId === "kenji" ? 0.07 : 0.05;
            shakeTimer =
              effectiveHeroId === "fist" ? 0.56 : isBoss ? 0.48 : 0.36;
            floatingText.spawn(
              cue.label ?? `JURUS -${cue.value ?? 0}!`,
              monsterX,
              floatY(isBoss ? 132 : 114),
              0xfbbf24,
              25,
            );
          } else if (cue.kind === "player_hurt") {
            monster.playAttack();
            player.playHurt();
            shakeTimer = isBoss ? 0.38 : 0.24;
            floatingText.spawn(
              `-${cue.value ?? 0}`,
              playerX,
              floatY(110),
              0xf43f5e,
              22,
            );
          } else if (cue.kind === "player_jump") {
            player.playJump();
            toriiSprite.visible = false;
            floatingText.spawn(
              cue.label ?? "LOMPAT +35%!",
              playerX + 40,
              floatY(116),
              0x34d399,
              20,
            );
          } else if (cue.kind === "monster_defeat") {
            monster.playDefeat();
            floatingText.spawn(
              cue.label ?? "KALAH!",
              monsterX,
              floatY(86),
              0x34d399,
              18,
            );
          } else if (cue.kind === "boss_defeat") {
            monster.playDefeat();
            shakeTimer = 0.46;
            floatingText.spawn(
              cue.label ?? "BOSS KALAH!",
              monsterX,
              floatY(120),
              0xfbbf24,
              26,
            );
          } else if (cue.kind === "boss_rage_start") {
            monster.setRageMode(true);
            parallax.setRageAtmosphere(true);
            shakeTimer = 0.55;
            floatingText.spawn(
              cue.label ?? "暴走モード! BOSS RAGE!",
              stageW * 0.5,
              floatY(126),
              0xf43f5e,
              24,
            );
          } else if (cue.kind === "rage_break") {
            player.playAttack(true);
            monster.playHurt(true);
            hitstopTimer = 0.08;
            shakeTimer = 0.6;
            floatingText.spawn(
              cue.label ?? `RAGE BREAK -${cue.value ?? 0}!`,
              monsterX,
              floatY(124),
              0xfbbf24,
              26,
            );
          } else if (cue.kind === "boss_siphon") {
            monster.playAttack();
            player.playHurt();
            shakeTimer = 0.48;
            floatingText.spawn(
              cue.label ?? "BOSS SIPHON!",
              monsterX,
              floatY(120),
              0xf43f5e,
              22,
            );
          } else if (cue.kind === "heal") {
            floatingText.spawn(
              `+${cue.value ?? 0} HP`,
              playerX,
              floatY(118),
              0x34d399,
              22,
            );
          } else if (cue.kind === "level_up") {
            floatingText.spawn(
              cue.label ?? "LEVEL UP!",
              playerX,
              floatY(124),
              0xfbbf24,
              24,
            );
          }
        }

        syncTickerState(true);
      };

      unsubscribe = useGameStore.subscribe(handleStoreChange);

      const handleVisibilityChange = () => {
        syncTickerState(true);
      };
      document.addEventListener("visibilitychange", handleVisibilityChange);
      removeVisibilityListener = () => {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        );
      };

      app.ticker.add((ticker) => {
        const deltaSec = Math.min(0.05, ticker.deltaMS / 1000);
        const state = useGameStore.getState();
        const isRunning = state.phase === "EXPLORING" && !state.isPaused;

        if (hitstopTimer > 0) {
          hitstopTimer -= deltaSec;
        } else {
          parallax.update(ticker.deltaTime, isRunning);
          player.update(deltaSec, isRunning ? "run" : "idle");
          monster.update(deltaSec);
          floatingText.update(deltaSec);
        }

        if (shakeTimer > 0) {
          shakeTimer -= deltaSec;
          const intensity = Math.min(14, (shakeTimer / 0.28) * 7);
          app.stage.x = (Math.random() - 0.5) * intensity * 2;
          app.stage.y = (Math.random() - 0.5) * intensity * 1.4;
        } else {
          app.stage.x = 0;
          app.stage.y = 0;
        }

        if (!isRunning) {
          syncTickerState();
          return;
        }

        internalDistance = Math.min(100, internalDistance + deltaSec * 12);
        const floored = Math.floor(internalDistance);
        if (floored !== lastBroadcastDistance) {
          lastBroadcastDistance = floored;
          state.setDistanceProgress(floored);
        }

        const m = state.triggeredMilestones;
        if (!m.monster1 && internalDistance >= 25) {
          state.markMilestone("monster1");
          state.spawnEncounter(
            getMonsterForEncounter(
              state.jlptLevel,
              state.currentStage,
              state.currentCheckpoint,
              0,
            ),
            0,
          );
          state.setPhase("ENCOUNTER");
        } else if (!m.shortcut && internalDistance >= 50) {
          state.markMilestone("shortcut");
          state.setPhase("SHORTCUT_GATE");
        } else if (!m.monster2 && internalDistance >= 65) {
          state.markMilestone("monster2");
          state.spawnEncounter(
            getMonsterForEncounter(
              state.jlptLevel,
              state.currentStage,
              state.currentCheckpoint,
              1,
            ),
            1,
          );
          state.setPhase("ENCOUNTER");
        } else if (!m.monster3 && internalDistance >= 82) {
          state.markMilestone("monster3");
          state.spawnEncounter(
            getMonsterForEncounter(
              state.jlptLevel,
              state.currentStage,
              state.currentCheckpoint,
              2,
            ),
            2,
          );
          state.setPhase("ENCOUNTER");
        } else if (
          isBossCheckpointSegment(state.currentCheckpoint) &&
          !m.boss &&
          internalDistance >= 96
        ) {
          state.markMilestone("boss");
          state.spawnEncounter(
            getStageEnderForStage(state.jlptLevel, state.currentStage),
            3,
          );
          state.setPhase("ENCOUNTER");
        } else if (
          !isBossCheckpointSegment(state.currentCheckpoint) &&
          internalDistance >= 100
        ) {
          state.setDistanceProgress(100);
          state.setPhase("CHECKPOINT_REACHED");
        }
      });

      syncTickerState(true);
    }

    void boot();

    return () => {
      cancelled = true;
      playerEntityRef.current = null;
      removeVisibilityListener();
      unsubscribe();
      resizeObserver?.disconnect();
      if (initialized) {
        app.destroy(true, { children: true, texture: false });
        disposeGenerated();
      }
    };
  }, [jlptLevel, effectiveHeroId, manifest]);

  const monsterHpPct = currentMonster
    ? Math.max(0, Math.round((currentMonster.hp / currentMonster.maxHp) * 100))
    : 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-night-950 shadow-2xl shadow-black/50">
      <div
        ref={containerRef}
        role="img"
        className="h-[190px] w-full sm:h-[220px]"
        aria-label={`Kanvas petualangan 2D zona JLPT ${jlptLevel}`}
      />

      {/* Lencana status di pojok kiri atas arena */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <StageStatusBadge />
      </div>

      {/* Bar HP monster aktif di pojok kanan atas arena */}
      {currentMonster ? (
        <div
          className={`pointer-events-none absolute top-3 right-3 w-48 rounded-xl border bg-night-950/92 p-2.5 sm:w-60 ${
            bossRageActive
              ? "border-rose-400 shadow-lg shadow-rose-600/50 ring-1 ring-rose-500/60"
              : currentMonster.tier === "mega_boss"
                ? "border-gold-400/80 shadow-lg shadow-rose-950/60"
                : currentMonster.tier === "mini_boss"
                  ? "border-amber-400/70 shadow-lg shadow-amber-950/50"
                  : currentMonster.tier === "captain"
                    ? "border-sky-400/65 shadow-lg shadow-sky-950/40"
                    : "border-rose-500/40"
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`truncate font-bold ${
                bossRageActive
                  ? "text-rose-300"
                  : currentMonster.tier === "mega_boss"
                    ? "text-gold-400"
                    : currentMonster.tier === "mini_boss"
                      ? "text-amber-300"
                      : currentMonster.tier === "captain"
                        ? "text-sky-300"
                        : "text-rose-200"
              }`}
            >
              {bossRageActive
                ? `暴走 · ${currentMonster.name}`
                : currentMonster.isAmbush
                  ? `JEBAKAN · ${currentMonster.name}`
                  : currentMonster.tier === "mega_boss"
                    ? `MEGA BOSS · ${currentMonster.name}`
                    : currentMonster.tier === "mini_boss"
                      ? `MINI-BOSS · ${currentMonster.name}`
                      : currentMonster.tier === "captain"
                        ? `CAPTAIN · ${currentMonster.name}`
                        : currentMonster.name}
            </span>
            <span className="font-mono text-[11px] text-rose-300">
              {currentMonster.hp}/{currentMonster.maxHp}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <p className="font-jp text-[10px] text-slate-400">
              {currentMonster.titleJp} · ATK {currentMonster.atk}
            </p>
            {bossRageActive ? (
              <span className="animate-pulse rounded bg-rose-600/80 px-1.5 py-0.5 text-[9px] font-black text-white uppercase">
                RAGE
              </span>
            ) : currentMonster.isAmbush ? (
              <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-black text-amber-300 uppercase">
                AMBUSH
              </span>
            ) : null}
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                currentMonster.tier === "mega_boss"
                  ? "bg-gradient-to-r from-crimson-600 via-rose-500 to-gold-400"
                  : currentMonster.tier === "mini_boss"
                    ? "bg-gradient-to-r from-amber-600 to-orange-400"
                    : currentMonster.tier === "captain"
                      ? "bg-gradient-to-r from-sky-600 to-cyan-400"
                      : "bg-gradient-to-r from-rose-600 to-amber-500"
              }`}
              style={{ width: `${monsterHpPct}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
