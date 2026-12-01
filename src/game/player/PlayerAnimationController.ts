import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

export type PlayerAnimationState = "idle" | "walk" | "jump" | "fall" | "land" | "collect" | "hit";

// Move apenas o visual. A posição física e as colisões ficam no PlayerController.
export class PlayerAnimationController {
  private walk: AnimationGroup | null = null;
  private walkPlaying = false;
  private state: PlayerAnimationState = "idle";
  private stateTime = 0;
  private action: "collect" | "hit" | null = null;
  private actionTime = 0;
  private landTime = 0;
  private wasAirborne = false;

  public constructor(private readonly pose: TransformNode, private readonly walkingSpeed: number) {}

  public setWalkAnimation(group: AnimationGroup | null): void {
    this.walk?.stop();
    this.walk = group;
    this.walkPlaying = false;
  }

  public currentState(): PlayerAnimationState { return this.state; }

  public react(action: "collect" | "hit"): void {
    this.action = action;
    this.actionTime = 0;
  }

  public halt(): void {
    if (this.walkPlaying) {
      this.walk?.stop();
      this.walkPlaying = false;
    }
  }

  public reset(): void {
    this.walk?.stop();
    this.walk?.reset();
    this.walkPlaying = false;
    this.state = "idle";
    this.stateTime = 0;
    this.action = null;
    this.actionTime = 0;
    this.landTime = 0;
    this.wasAirborne = false;
    this.pose.position.y = 0;
    this.pose.rotation.x = 0;
    this.pose.rotation.z = 0;
  }

  public update(deltaSeconds: number, speed: number, verticalVelocity: number, grounded: boolean): void {
    const airborne = verticalVelocity > 0.15 || !grounded;
    if (this.wasAirborne && !airborne) this.landTime = 0.22;
    this.wasAirborne = airborne;
    this.landTime = Math.max(0, this.landTime - deltaSeconds);

    if (this.action !== null) {
      this.actionTime += deltaSeconds;
      if (this.actionTime >= (this.action === "collect" ? 0.55 : 0.5)) this.action = null;
    }

    let next: PlayerAnimationState;
    if (this.action !== null) next = this.action;
    else if (verticalVelocity > 0.15) next = "jump";
    else if (!grounded) next = "fall";
    else if (this.landTime > 0) next = "land";
    else next = speed > 0.15 ? "walk" : "idle";

    if (next !== this.state) {
      this.state = next;
      this.stateTime = 0;
    } else {
      this.stateTime += deltaSeconds;
    }

    if (next === "walk" && this.walk !== null) {
      if (!this.walkPlaying) {
        this.walk.start(true);
        this.walkPlaying = true;
      }
      this.walk.speedRatio = Math.max(0.65, Math.min(1.35, speed / this.walkingSpeed));
    } else if (this.walkPlaying) {
      this.walk?.stop();
      this.walk?.reset();
      this.walkPlaying = false;
    }

    let height = 0;
    let lean = 0;
    let tilt = 0;
    switch (next) {
      case "idle":
        height = 0.025 * Math.sin(this.stateTime * 2.4);
        lean = 0.015 * Math.sin(this.stateTime * 1.7);
        break;
      case "walk":
        height = 0.025 * Math.sin(this.stateTime * 11);
        lean = 0.025 * Math.sin(this.stateTime * 5.5);
        break;
      case "jump":
        height = 0.04;
        tilt = -0.12;
        break;
      case "fall":
        tilt = 0.09;
        break;
      case "land": {
        const progress = 1 - this.landTime / 0.22;
        height = -0.08 * Math.sin(Math.PI * progress);
        tilt = 0.08 * Math.sin(Math.PI * progress);
        break;
      }
      case "collect": {
        const progress = Math.min(1, this.actionTime / 0.55);
        height = 0.13 * Math.sin(Math.PI * progress);
        lean = 0.12 * Math.sin(2 * Math.PI * progress);
        break;
      }
      case "hit": {
        const progress = Math.min(1, this.actionTime / 0.5);
        height = -0.07 * Math.sin(Math.PI * progress);
        tilt = 0.16 * Math.sin(Math.PI * progress);
        lean = 0.09 * Math.sin(2 * Math.PI * progress);
        break;
      }
    }
    const blend = 1 - Math.exp(-15 * deltaSeconds);
    this.pose.position.y += (height - this.pose.position.y) * blend;
    this.pose.rotation.x += (tilt - this.pose.rotation.x) * blend;
    this.pose.rotation.z += (lean - this.pose.rotation.z) * blend;
  }
}
