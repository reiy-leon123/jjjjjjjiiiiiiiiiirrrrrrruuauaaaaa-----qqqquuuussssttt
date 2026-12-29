"use client";

import { Container, type Texture, TilingSprite } from "pixi.js";

function lerpTint(
  targetR: number,
  targetG: number,
  targetB: number,
  t: number,
): number {
  const r = Math.round(255 + (targetR - 255) * t);
  const g = Math.round(255 + (targetG - 255) * t);
  const b = Math.round(255 + (targetB - 255) * t);
  return (r << 16) | (g << 8) | b;
}

export class ParallaxController {
  public readonly container = new Container();
  private readonly farLayer: TilingSprite;
  private readonly midLayer: TilingSprite;
  private readonly groundLayer: TilingSprite;
  private speedFactor = 1;
  private bossAtmosphere = false;
  private bossLerp = 0;
  private rageAtmosphere = false;
  private rageLerp = 0;
  private readonly groundHeight = 72;
  private readonly isArenaMode: boolean;

  constructor(
    textures: { far: Texture; mid: Texture; ground: Texture },
    width: number,
    height: number,
  ) {
    this.isArenaMode = textures.ground.height >= 256;
    this.farLayer = new TilingSprite({ texture: textures.far, width, height });
    this.midLayer = new TilingSprite({
      texture: textures.mid,
      width,
      height: Math.max(120, textures.mid.height),
    });
    this.groundLayer = new TilingSprite({
      texture: textures.ground,
      width,
      height: this.groundHeight,
    });

    this.container.addChild(this.farLayer, this.midLayer, this.groundLayer);
    this.resize(width, height);
  }

  public getGroundTopY(height: number): number {
    if (this.isArenaMode) {
      return Math.round(height * 0.8);
    }
    return height - this.groundHeight + 12;
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);

    if (this.isArenaMode) {
      const layers = [this.farLayer, this.midLayer, this.groundLayer];
      for (const layer of layers) {
        layer.x = 0;
        layer.y = 0;
        layer.width = safeW;
        layer.height = safeH;
        const scale = safeH / Math.max(1, layer.texture.height);
        layer.tileScale.set(scale, scale);
      }
      return;
    }

    this.farLayer.width = safeW;
    this.farLayer.height = safeH;
    const farScale = safeH / Math.max(1, this.farLayer.texture.height);
    this.farLayer.tileScale.set(farScale, farScale);

    const midTargetH = Math.max(130, safeH * 0.65);
    const midScale = midTargetH / Math.max(1, this.midLayer.texture.height);
    this.midLayer.width = safeW;
    this.midLayer.height = midTargetH;
    this.midLayer.tileScale.set(midScale, midScale);
    this.midLayer.y = safeH - this.groundHeight - midTargetH + 22;

    this.groundLayer.width = safeW;
    this.groundLayer.height = this.groundHeight;
    this.groundLayer.y = safeH - this.groundHeight;
  }

  public setBossAtmosphere(active: boolean): void {
    this.bossAtmosphere = active;
    if (!active) {
      this.rageAtmosphere = false;
    }
  }

  public setRageAtmosphere(active: boolean): void {
    this.rageAtmosphere = active;
  }

  public update(deltaTime: number, isScrolling: boolean): void {
    const targetBoss = this.bossAtmosphere ? 1 : 0;
    const targetRage = this.rageAtmosphere ? 1 : 0;
    let tintChanged = false;
    if (Math.abs(targetBoss - this.bossLerp) > 0.005) {
      this.bossLerp +=
        (targetBoss - this.bossLerp) * Math.min(1, 0.06 * deltaTime);
      tintChanged = true;
    }
    if (Math.abs(targetRage - this.rageLerp) > 0.005) {
      this.rageLerp +=
        (targetRage - this.rageLerp) * Math.min(1, 0.08 * deltaTime);
      tintChanged = true;
    }
    if (tintChanged) {
      const rFar = 190 + (150 - 190) * this.rageLerp;
      const gFar = 95 + (42 - 95) * this.rageLerp;
      const bFar = 118 + (62 - 118) * this.rageLerp;
      const rMid = 205 + (170 - 205) * this.rageLerp;
      const gMid = 110 + (50 - 110) * this.rageLerp;
      const bMid = 128 + (72 - 128) * this.rageLerp;
      const rGnd = 196 + (160 - 196) * this.rageLerp;
      const gGnd = 118 + (56 - 118) * this.rageLerp;
      const bGnd = 132 + (74 - 132) * this.rageLerp;
      this.farLayer.tint = lerpTint(rFar, gFar, bFar, this.bossLerp);
      this.midLayer.tint = lerpTint(rMid, gMid, bMid, this.bossLerp);
      this.groundLayer.tint = lerpTint(rGnd, gGnd, bGnd, this.bossLerp);
    }

    const targetFactor = isScrolling ? 1 : 0;
    const lerpAlpha = Math.min(1, 0.14 * deltaTime);
    this.speedFactor += (targetFactor - this.speedFactor) * lerpAlpha;

    if (this.speedFactor < 0.005) {
      this.speedFactor = 0;
      return;
    }

    const dt = deltaTime * this.speedFactor;
    if (this.isArenaMode) {
      this.farLayer.tilePosition.x -= 0.16 * dt;
      this.midLayer.tilePosition.x -= 0.72 * dt;
      this.groundLayer.tilePosition.x -= 2.55 * dt;
      return;
    }
    this.farLayer.tilePosition.x -= 0.35 * dt;
    this.midLayer.tilePosition.x -= 1.15 * dt;
    this.groundLayer.tilePosition.x -= 2.85 * dt;
  }
}
