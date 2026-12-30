"use client";

import {
  AnimatedSprite,
  Container,
  Graphics,
  Text,
  type Texture,
} from "pixi.js";
import type { CharacterGender } from "@/db/schema";
import { PLAYER_ANIM_FRAMING, type PlayerSpriteState } from "@/lib/assets";
import type { MonsterTier } from "@/lib/combat";
import type { LoadedMonsterFrames, LoadedPlayerFrames } from "./AssetLoader";

export type PlayerAnimState = PlayerSpriteState;
export type MonsterAnimState = "idle" | "attack" | "hurt" | "dead";

function computeScaleToHeight(texture: Texture, targetHeight: number): number {
  const h = Math.max(1, texture.height);
  return targetHeight / h;
}

export class PlayerEntity {
  public readonly container = new Container();
  private readonly overdriveAura: Graphics;
  private readonly sprite: AnimatedSprite;
  private readonly shadow: Graphics;
  private readonly frames: LoadedPlayerFrames;
  private readonly gender: CharacterGender;
  private state: PlayerAnimState = "run";
  private facing: 1 | -1 = 1;
  private overdrive = false;
  private slashAuraColor: number | null = null;
  private baseX = 140;
  private baseY = 240;
  private targetHeight = 152;
  private footOffsetY = 0;
  private timer = 0;
  private actionTimer = 0;
  private lungeTimer = 0;
  private flashTimer = 0;
  private jumpTimer = 0;
  private flashColor = 0xffffff;

  constructor(frames: LoadedPlayerFrames, gender: CharacterGender = "male") {
    this.frames = frames;
    this.gender = gender;

    this.shadow = new Graphics();
    this.shadow.ellipse(0, 0, 34, 8).fill({ color: 0x000000, alpha: 0.42 });

    this.overdriveAura = new Graphics();
    this.overdriveAura
      .circle(0, -68, 56)
      .fill({ color: 0xf59e0b, alpha: 0.14 });
    this.overdriveAura
      .circle(0, -68, 48)
      .stroke({ color: 0xfbbf24, width: 2.5, alpha: 0.6 });
    this.overdriveAura.visible = false;

    this.sprite = new AnimatedSprite(frames.run);
    this.sprite.anchor.set(0.5, 1);
    this.sprite.animationSpeed = 0.16;
    this.sprite.play();

    this.container.addChild(this.shadow, this.overdriveAura, this.sprite);
    this.applyScale();
  }

  public setFacing(facing: 1 | -1): void {
    if (this.facing === facing) return;
    this.facing = facing;
    this.applyScale();
  }

  public setOverdrive(active: boolean): void {
    this.overdrive = active;
    this.overdriveAura.visible = active;
  }

  public setSlashAuraColor(hex: string | null): void {
    if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
      this.slashAuraColor = null;
      return;
    }
    this.slashAuraColor = Number.parseInt(hex.slice(1), 16);
  }

  public setBasePosition(
    x: number,
    groundY: number,
    targetHeight: number,
  ): void {
    this.baseX = x;
    this.baseY = groundY;
    this.targetHeight = targetHeight;
    this.container.x = x;
    this.container.y = groundY;
    this.applyScale();
  }

  private applyScale(): void {
    const tex = this.sprite.textures[0] as Texture | undefined;
    if (!tex) return;
    const framing = PLAYER_ANIM_FRAMING[this.gender][this.state];
    const scale =
      computeScaleToHeight(tex, this.targetHeight) * framing.scaleFactor;
    this.sprite.scale.set(scale * this.facing, scale);
    // Hanya terapkan kompensasi celah bawah pada sprite beresolusi penuh (bukan fallback prosedural kecil)
    this.footOffsetY =
      tex.height >= 256 ? framing.bottomGapRatio * tex.height * scale : 0;
  }

  public setState(next: PlayerAnimState): void {
    if (this.state === next) return;
    this.state = next;
    const list = this.frames[next];
    this.sprite.textures = list;
    this.sprite.loop = next === "idle" || next === "run";
    this.sprite.animationSpeed =
      next === "run"
        ? 0.16
        : next === "attack"
          ? 0.24
          : next === "hurt"
            ? 0.18
            : 0.08;
    this.applyScale();
    this.sprite.gotoAndPlay(0);
  }

  public playAttack(isCritical: boolean): void {
    this.setState("attack");
    this.actionTimer = 0.46;
    this.lungeTimer = 0.36;
    if (isCritical) {
      this.flashTimer = 0.28;
      this.flashColor = 0xfbbf24;
    } else if (this.slashAuraColor !== null) {
      this.flashTimer = 0.2;
      this.flashColor = this.slashAuraColor;
    } else {
      this.flashTimer = 0;
    }
  }

  public playHurt(): void {
    this.setState("hurt");
    this.actionTimer = 0.42;
    this.flashTimer = 0.3;
    this.flashColor = 0xf43f5e;
  }

  public playJump(): void {
    this.setState("jump");
    this.jumpTimer = 0.72;
    this.actionTimer = 0.72;
  }

  public hasActiveEffects(): boolean {
    return (
      this.actionTimer > 0 ||
      this.lungeTimer > 0 ||
      this.flashTimer > 0 ||
      this.jumpTimer > 0
    );
  }

  public update(deltaSec: number, defaultState: PlayerAnimState): void {
    this.timer += deltaSec;

    if (this.actionTimer > 0) {
      this.actionTimer -= deltaSec;
      if (this.actionTimer <= 0 && this.state !== defaultState) {
        this.setState(defaultState);
      }
    } else if (this.state !== defaultState) {
      this.setState(defaultState);
    }

    // Lunge ke arah hadap saat menyerang
    let offsetX = 0;
    if (this.lungeTimer > 0) {
      this.lungeTimer -= deltaSec;
      const p = 1 - Math.max(0, this.lungeTimer) / 0.36;
      offsetX = Math.sin(p * Math.PI) * 58 * this.facing;
    }

    // Lompatan parabola saat Shortcut Gate berhasil
    let offsetY = 0;
    let rotation = 0;
    if (this.jumpTimer > 0) {
      this.jumpTimer -= deltaSec;
      const p = 1 - Math.max(0, this.jumpTimer) / 0.72;
      offsetY = -Math.sin(p * Math.PI) * 86;
      rotation = Math.sin(p * Math.PI) * 0.1;
    } else if (this.state === "run" && this.frames.run.length <= 1) {
      // Animasi langkah prosedural bila frame run baru 1 gambar
      offsetY = -Math.abs(Math.sin(this.timer * 10)) * 9;
      rotation = Math.sin(this.timer * 10) * 0.035;
    } else if (this.state === "run") {
      offsetY = -Math.abs(Math.sin(this.timer * 9)) * 3;
    } else if (this.state === "idle" && this.frames.idle.length <= 1) {
      offsetY = Math.sin(this.timer * 2.6) * 2;
    }

    if (this.overdrive && this.overdriveAura.visible) {
      const pulse = 0.96 + Math.sin(this.timer * 8) * 0.1;
      this.overdriveAura.scale.set(pulse, pulse);
      this.overdriveAura.alpha = 0.72 + Math.sin(this.timer * 8) * 0.22;
      this.overdriveAura.y = offsetY;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= deltaSec;
      this.sprite.tint = this.flashColor;
      if (this.flashColor === 0xf43f5e) {
        offsetX -= Math.sin(this.timer * 48) * 6 * this.facing;
      }
    } else {
      this.sprite.tint = 0xffffff;
    }

    this.container.x = this.baseX + offsetX;
    this.container.y = this.baseY;
    this.sprite.y = offsetY + this.footOffsetY;
    this.sprite.rotation = rotation;
    this.shadow.scale.set(1 + offsetY / 260, 1);
  }
}

export class MonsterEntity {
  public readonly container = new Container();
  private readonly aura: Graphics;
  private readonly sprite: AnimatedSprite;
  private readonly shadow: Graphics;
  private readonly monsterSets: LoadedMonsterFrames[];
  private readonly miniBossSets: LoadedMonsterFrames[];
  private readonly captainSet: LoadedMonsterFrames;
  private readonly bossSets: LoadedMonsterFrames[];
  private currentSet: LoadedMonsterFrames;
  private animState: MonsterAnimState = "idle";
  private tier: MonsterTier = "normal";
  private isBoss = false;
  private isRage = false;
  private visible = false;
  private actionTimer = 0;
  private defeatTimer = 0;
  private lungeTimer = 0;
  private flashTimer = 0;
  private timer = 0;
  private targetX = 520;
  private currentX = 900;
  private baseY = 240;
  private targetHeight = 132;
  private stageWidth = 760;

  constructor(
    monsterSets: LoadedMonsterFrames[],
    bossSetOrList: LoadedMonsterFrames | LoadedMonsterFrames[],
    miniBossSets?: LoadedMonsterFrames[],
    captainSet?: LoadedMonsterFrames,
  ) {
    this.monsterSets = monsterSets;
    this.bossSets = Array.isArray(bossSetOrList)
      ? bossSetOrList
      : [bossSetOrList];
    const primaryBoss = this.bossSets[0] ?? monsterSets[0];
    this.miniBossSets =
      miniBossSets && miniBossSets.length > 0 ? miniBossSets : [primaryBoss];
    this.captainSet = captainSet ?? primaryBoss;
    this.currentSet = monsterSets[0] ?? primaryBoss;
    this.shadow = new Graphics();
    this.shadow.ellipse(0, 0, 38, 8).fill({ color: 0x000000, alpha: 0.45 });

    this.aura = new Graphics();
    this.drawAuraForTier("mega_boss");
    this.aura.visible = false;

    this.sprite = new AnimatedSprite(this.currentSet.idle);
    this.sprite.anchor.set(0.5, 1);
    this.sprite.animationSpeed = 0.11;
    this.sprite.play();
    this.container.addChild(this.shadow, this.aura, this.sprite);
    this.container.visible = false;
  }

  private drawAuraForTier(tier: MonsterTier): void {
    this.aura.clear();
    if (tier === "mega_boss") {
      this.aura.circle(0, -86, 88).fill({ color: 0xe11d48, alpha: 0.18 });
      this.aura.circle(0, -86, 70).stroke({
        color: 0xfbbf24,
        width: 3,
        alpha: 0.42,
      });
    } else if (tier === "mini_boss") {
      this.aura.circle(0, -76, 72).fill({ color: 0xf59e0b, alpha: 0.14 });
      this.aura.circle(0, -76, 56).stroke({
        color: 0xfb923c,
        width: 2.5,
        alpha: 0.36,
      });
    } else if (tier === "captain") {
      this.aura.circle(0, -70, 62).fill({ color: 0x38bdf8, alpha: 0.12 });
      this.aura.circle(0, -70, 48).stroke({
        color: 0x7dd3fc,
        width: 2,
        alpha: 0.32,
      });
    }
  }

  public setLayout(
    stageWidth: number,
    targetX: number,
    groundY: number,
    targetHeight: number,
  ): void {
    this.stageWidth = stageWidth;
    this.targetX = targetX;
    this.baseY = groundY;
    this.targetHeight = targetHeight;
    this.container.y = groundY;
    this.applyScale();
  }

  private effectiveHeight(): number {
    if (this.currentSet.isAnimated) {
      if (this.tier === "mega_boss") return this.targetHeight * 1.85;
      if (this.tier === "mini_boss") return this.targetHeight * 1.56;
      if (this.tier === "captain") return this.targetHeight * 1.44;
      return this.targetHeight * 1.28;
    }
    if (this.tier === "mega_boss") return this.targetHeight * 1.55;
    if (this.tier === "mini_boss") return this.targetHeight * 1.3;
    if (this.tier === "captain") return this.targetHeight * 1.18;
    return this.targetHeight;
  }

  private applyScale(): void {
    const tex = this.sprite.textures[0] as Texture | undefined;
    if (!tex) return;
    const scale = computeScaleToHeight(tex, this.effectiveHeight());
    this.sprite.scale.set(scale, scale);
    const shadowScale =
      this.tier === "mega_boss"
        ? 1.6
        : this.tier === "mini_boss"
          ? 1.32
          : this.tier === "captain"
            ? 1.18
            : 1;
    this.shadow.scale.set(shadowScale, 1);
  }

  private setAnimState(next: MonsterAnimState, force = false): void {
    if (!force && this.animState === next) return;
    this.animState = next;
    const frames = this.currentSet[next];
    this.sprite.textures = frames;
    this.sprite.loop = next === "idle";
    this.sprite.animationSpeed =
      next === "idle"
        ? 0.11
        : next === "attack"
          ? 0.22
          : next === "hurt"
            ? 0.2
            : 0.16;
    this.applyScale();
    if (frames.length > 1) {
      this.sprite.gotoAndPlay(0);
    } else {
      this.sprite.gotoAndStop(0);
    }
  }

  public spawn(variantIndex: number, isBoss = false): void {
    this.spawnByTier(isBoss ? "mega_boss" : "normal", variantIndex);
  }

  public spawnWithFrames(tier: MonsterTier, frames: LoadedMonsterFrames): void {
    this.tier = tier;
    this.isBoss = tier !== "normal";
    this.isRage = false;
    this.currentSet = frames;

    this.drawAuraForTier(tier);
    this.aura.visible = tier !== "normal";
    this.visible = true;
    this.actionTimer = 0;
    this.defeatTimer = 0;
    this.lungeTimer = 0;
    this.flashTimer = 0;
    this.currentX = this.stageWidth + 160;
    this.container.alpha = 1;
    this.container.visible = true;
    this.sprite.tint = 0xffffff;
    this.sprite.y = 0;
    this.setAnimState("idle", true);
  }

  public spawnByTier(tier: MonsterTier, spriteIndex = 0): void {
    const safeIdx = Math.max(0, Math.floor(spriteIndex));
    let selected: LoadedMonsterFrames;
    if (tier === "mega_boss") {
      selected =
        this.bossSets[safeIdx % this.bossSets.length] ??
        this.bossSets[0] ??
        this.monsterSets[0];
    } else if (tier === "mini_boss") {
      selected =
        this.miniBossSets[safeIdx % this.miniBossSets.length] ??
        this.miniBossSets[0] ??
        this.bossSets[0];
    } else if (tier === "captain") {
      selected = this.captainSet;
    } else {
      selected =
        this.monsterSets[safeIdx % this.monsterSets.length] ??
        this.monsterSets[0] ??
        this.bossSets[0];
    }
    this.spawnWithFrames(tier, selected);
  }

  public hasActiveEffects(): boolean {
    if (!this.visible) return false;
    return (
      this.actionTimer > 0 ||
      this.defeatTimer > 0 ||
      this.lungeTimer > 0 ||
      this.flashTimer > 0 ||
      Math.abs(this.targetX - this.currentX) > 2
    );
  }

  public setRageMode(active: boolean): void {
    this.isRage = this.tier === "mega_boss" && active;
    if (this.tier === "mega_boss") {
      this.aura.visible = true;
    }
  }

  public hideImmediate(): void {
    this.visible = false;
    this.tier = "normal";
    this.isBoss = false;
    this.isRage = false;
    this.aura.visible = false;
    this.actionTimer = 0;
    this.defeatTimer = 0;
    this.container.visible = false;
    // Kembalikan referensi sprite ke placeholder awal agar tekstur lazy lama aman di-unload
    const fallback = this.monsterSets[0];
    if (fallback && this.currentSet !== fallback) {
      this.currentSet = fallback;
      this.sprite.textures = fallback.idle;
      this.sprite.gotoAndStop(0);
    }
  }

  public playHurt(isCritical: boolean): void {
    this.setAnimState("hurt", true);
    this.actionTimer = isCritical ? 0.42 : 0.34;
    this.flashTimer = isCritical ? 0.34 : 0.24;
  }

  public playAttack(): void {
    this.setAnimState("attack", true);
    this.actionTimer = 0.48;
    this.lungeTimer = 0.36;
  }

  public playDefeat(): void {
    this.setAnimState("dead", true);
    this.actionTimer = 0;
    this.defeatTimer = this.isBoss ? 0.85 : 0.65;
  }

  public update(deltaSec: number): void {
    if (!this.visible) return;
    this.timer += deltaSec;

    if (this.defeatTimer <= 0 && this.actionTimer > 0) {
      this.actionTimer -= deltaSec;
      if (this.actionTimer <= 0 && this.animState !== "idle") {
        this.setAnimState("idle");
      }
    }

    // Slide masuk dari kanan
    this.currentX +=
      (this.targetX - this.currentX) * Math.min(1, deltaSec * 6.5);

    let offsetX = 0;
    const offsetY = this.currentSet.isAnimated
      ? this.animState === "dead"
        ? 0
        : Math.sin(this.timer * 2.6) * 2
      : Math.sin(this.timer * (this.isBoss ? 2.4 : 3.1)) *
        (this.isBoss ? 5 : 4);

    if (this.isBoss && this.defeatTimer <= 0) {
      const pulseSpeed = this.isRage ? 9.5 : 4.2;
      const baseScale = this.isRage ? 1.18 : 0.94;
      const amp = this.isRage ? 0.14 : 0.08;
      const pulse = baseScale + Math.sin(this.timer * pulseSpeed) * amp;
      this.aura.scale.set(pulse, pulse);
      this.aura.alpha = this.isRage
        ? 0.85 + Math.sin(this.timer * pulseSpeed) * 0.15
        : 0.65 + Math.sin(this.timer * pulseSpeed) * 0.25;
      this.aura.y = offsetY;
    }

    if (this.lungeTimer > 0) {
      this.lungeTimer -= deltaSec;
      const p = 1 - Math.max(0, this.lungeTimer) / 0.36;
      offsetX = -Math.sin(p * Math.PI) * (this.isBoss ? 72 : 56);
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= deltaSec;
      this.sprite.tint = 0xf43f5e;
      offsetX += Math.sin(this.timer * 56) * 7;
    } else if (this.isRage) {
      this.sprite.tint = Math.sin(this.timer * 8) > 0 ? 0xff7b8a : 0xff4d6d;
    } else if (this.isBoss && this.lungeTimer > 0) {
      this.sprite.tint = 0xff9aa2;
    } else {
      this.sprite.tint = 0xffffff;
    }

    if (this.defeatTimer > 0) {
      const total = this.isBoss ? 0.85 : 0.65;
      this.defeatTimer -= deltaSec;
      const ratio = Math.max(0, this.defeatTimer / total);
      if (this.currentSet.isAnimated) {
        // Tahan pose tumbang sejenak sebelum memudar halus di lantai
        this.container.alpha = ratio > 0.65 ? 1 : ratio / 0.65;
        this.sprite.y = 0;
      } else {
        this.container.alpha = ratio;
        this.sprite.y = -(1 - ratio) * 28;
        const tex = this.sprite.textures[0] as Texture | undefined;
        if (tex) {
          const baseScale = computeScaleToHeight(tex, this.effectiveHeight());
          this.sprite.scale.set(baseScale * (0.6 + ratio * 0.4));
        }
      }
      if (this.defeatTimer <= 0) {
        this.visible = false;
        this.isBoss = false;
        this.aura.visible = false;
        this.container.visible = false;
      }
    } else {
      this.container.alpha = 1;
      this.sprite.y = offsetY;
    }

    this.container.x = this.currentX + offsetX;
    this.container.y = this.baseY;
  }
}

interface PopupEntry {
  text: Text;
  life: number;
  maxLife: number;
  vy: number;
}

export class FloatingTextManager {
  public readonly container = new Container();
  private readonly items: PopupEntry[] = [];

  public spawn(
    label: string,
    x: number,
    y: number,
    color: number,
    fontSize = 24,
  ): void {
    const text = new Text({
      text: label,
      style: {
        fontFamily: "Segoe UI, system-ui, sans-serif",
        fontSize,
        fontWeight: "900",
        fill: color,
        stroke: { color: 0x070914, width: 4 },
      },
    });
    text.anchor.set(0.5, 0.5);
    text.x = x;
    text.y = y;
    this.container.addChild(text);
    this.items.push({
      text,
      life: 0.95,
      maxLife: 0.95,
      vy: 48,
    });
  }

  public hasActiveItems(): boolean {
    return this.items.length > 0;
  }

  public update(deltaSec: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const entry = this.items[i];
      if (!entry) continue;
      entry.life -= deltaSec;
      entry.text.y -= entry.vy * deltaSec;
      entry.text.alpha = Math.max(0, entry.life / entry.maxLife);
      if (entry.life <= 0) {
        this.container.removeChild(entry.text);
        entry.text.destroy();
        this.items.splice(i, 1);
      }
    }
  }
}
