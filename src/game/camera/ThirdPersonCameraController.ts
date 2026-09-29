import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Ray } from "@babylonjs/core/Culling/ray";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { GameConfig } from "../config/GameConfig";

export class ThirdPersonCameraController {
  public readonly camera: ArcRotateCamera;
  private active = false;

  public constructor(private readonly scene: Scene, private readonly canvas: HTMLCanvasElement) {
    this.camera = new ArcRotateCamera(
      "third-person-camera",
      Math.PI / 2,
      GameConfig.camera.beta,
      GameConfig.camera.radius,
      new Vector3(0, GameConfig.player.startPosition.y + GameConfig.camera.targetOffset.y, GameConfig.player.startPosition.z),
      scene
    );
    this.camera.minZ = 0.1;
    this.camera.lowerBetaLimit = GameConfig.camera.minBeta;
    this.camera.upperBetaLimit = GameConfig.camera.maxBeta;
    this.camera.lowerRadiusLimit = 0.65;
    this.camera.upperRadiusLimit = GameConfig.camera.radius;
    this.camera.inertia = 0;
    this.camera.panningSensibility = 0;
    this.camera.inputs.clear();
    this.canvas.addEventListener("mousemove", this.handleMouseMove);
    this.canvas.addEventListener("click", this.requestPointerLock);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
  }

  public enableControls(): void {
    this.active = true;
    this.requestPointerLock();
  }

  public disableControls(): void {
    this.active = false;
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
  }

  public forwardDirection(): Vector3 {
    return new Vector3(-Math.cos(this.camera.alpha), 0, -Math.sin(this.camera.alpha));
  }

  public update(playerPosition: Vector3, deltaSeconds: number): void {
    const targetHeight = Math.min(GameConfig.camera.targetOffset.y, 0.45 + this.camera.radius * 0.08);
    this.camera.target.set(
      playerPosition.x + GameConfig.camera.targetOffset.x,
      GameConfig.player.startPosition.y + targetHeight,
      playerPosition.z + GameConfig.camera.targetOffset.z
    );

    const { alpha, beta } = this.camera;
    const direction = new Vector3(
      Math.cos(alpha) * Math.sin(beta),
      Math.cos(beta),
      Math.sin(alpha) * Math.sin(beta)
    );
    const ray = new Ray(this.camera.target, direction, GameConfig.camera.radius);
    const hit = this.scene.pickWithRay(ray, (mesh) => mesh.metadata?.["cameraBlocker"] === true);
    const safeRadius = hit?.hit === true
      ? Math.max(0.65, hit.distance - 0.22)
      : GameConfig.camera.radius;
    const speed = safeRadius < this.camera.radius ? 25 : 5;
    const blend = 1 - Math.exp(-speed * deltaSeconds);
    this.camera.radius += (safeRadius - this.camera.radius) * blend;
    const closeView = Math.max(0, Math.min(1, (4 - this.camera.radius) / 3));
    this.camera.fov = 0.8 + closeView * 0.8;
  }

  public reset(): void {
    this.camera.alpha = Math.PI / 2;
    this.camera.beta = GameConfig.camera.beta;
    this.camera.radius = GameConfig.camera.radius;
    this.camera.fov = 0.8;
    this.camera.inertialAlphaOffset = 0;
    this.camera.inertialBetaOffset = 0;
  }

  public dispose(): void {
    this.disableControls();
    this.canvas.removeEventListener("mousemove", this.handleMouseMove);
    this.canvas.removeEventListener("click", this.requestPointerLock);
    this.canvas.removeEventListener("wheel", this.handleWheel);
  }

  private readonly requestPointerLock = (): void => {
    if (!this.active || document.pointerLockElement === this.canvas) {
      return;
    }
    try {
      void Promise.resolve(this.canvas.requestPointerLock()).catch(() => {});
    } catch {
      // Sem Pointer Lock, mover o cursor sobre o canvas ainda gira a câmera.
    }
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (!this.active) {
      return;
    }
    this.camera.alpha += event.movementX * 0.0025;
    this.camera.beta = Math.max(
      GameConfig.camera.minBeta,
      Math.min(GameConfig.camera.maxBeta, this.camera.beta - event.movementY * 0.002)
    );
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    if (!this.active) {
      return;
    }
    event.preventDefault();
    this.camera.alpha += event.deltaX * 0.0025;
    this.camera.beta = Math.max(
      GameConfig.camera.minBeta,
      Math.min(GameConfig.camera.maxBeta, this.camera.beta - event.deltaY * 0.002)
    );
  };
}
