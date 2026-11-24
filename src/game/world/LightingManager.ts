import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import type { Scene } from "@babylonjs/core/scene";
import { GameConfig } from "../config/GameConfig";

export class LightingManager {
  private readonly playerLight: PointLight;

  public constructor(scene: Scene) {
    const multiplier = GameConfig.lighting.brightnessMultiplier;

    const ambientLight = new HemisphericLight("ambient-light", Vector3.Up(), scene);
    ambientLight.diffuse = new Color3(0.58, 0.66, 0.76);
    ambientLight.groundColor = new Color3(0.012, 0.018, 0.026);
    ambientLight.intensity = GameConfig.lighting.ambientBaseIntensity * multiplier;

    this.playerLight = new PointLight("player-light", Vector3.Zero(), scene);
    this.playerLight.diffuse = new Color3(1.0, 0.87, 0.64);
    this.playerLight.intensity = GameConfig.lighting.playerBaseIntensity * multiplier;
    this.playerLight.range = GameConfig.lighting.playerRange;
  }

  public follow(playerPosition: Vector3): void {
    this.playerLight.position.copyFrom(playerPosition).addInPlace(new Vector3(0, 1.8, 0));
  }
}
