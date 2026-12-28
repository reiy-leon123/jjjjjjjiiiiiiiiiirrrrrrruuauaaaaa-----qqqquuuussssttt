"use client";

import { Container, type Texture, TilingSprite } from "pixi.js";

export class ParallaxController {
  public readonly container = new Container();
  private readonly farLayer: TilingSprite;
  private readonly midLayer: TilingSprite;
  private readonly groundLayer: TilingSprite;
  private speedFactor = 1;
  private readonly groundHeight = 72;

  constructor(
    textures: { far: Texture; mid: Texture; ground: Texture },
    width: number,
    height: number,
  ) {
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
    return height - this.groundHeight + 12;
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);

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

  public update(deltaTime: number, isScrolling: boolean): void {
    const targetFactor = isScrolling ? 1 : 0;
    const lerpAlpha = Math.min(1, 0.14 * deltaTime);
    this.speedFactor += (targetFactor - this.speedFactor) * lerpAlpha;

    if (this.speedFactor < 0.005) {
      this.speedFactor = 0;
      return;
    }

    const dt = deltaTime * this.speedFactor;
    this.farLayer.tilePosition.x -= 0.35 * dt;
    this.midLayer.tilePosition.x -= 1.15 * dt;
    this.groundLayer.tilePosition.x -= 2.85 * dt;
  }
}
