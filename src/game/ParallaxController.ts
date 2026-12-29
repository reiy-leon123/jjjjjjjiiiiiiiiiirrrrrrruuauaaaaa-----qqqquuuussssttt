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
  }

  public update(deltaTime: number, isScrolling: boolean): void {
    const targetBoss = this.bossAtmosphere ? 1 : 0;
    if (Math.abs(targetBoss - this.bossLerp) > 0.005) {
      this.bossLerp +=
        (targetBoss - this.bossLerp) * Math.min(1, 0.06 * deltaTime);
      this.farLayer.tint = lerpTint(190, 95, 118, this.bossLerp);
      this.midLayer.tint = lerpTint(205, 110, 128, this.bossLerp);
      this.groundLayer.tint = lerpTint(196, 118, 132, this.bossLerp);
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
