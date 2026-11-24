import { Vector3 } from "@babylonjs/core/Maths/math.vector";

const MOVEMENT_KEYS = new Set([
  "KeyW", "KeyS", "KeyA", "KeyD",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"
]);

export class PlayerInput {
  private readonly pressedKeys = new Set<string>();
  private jumpRequested = false;

  public register(): void {
    window.addEventListener("keydown", this.handleKeyDown, { passive: false });
    window.addEventListener("keyup", this.handleKeyUp, { passive: false });
    window.addEventListener("blur", this.handleBlur);
  }

  public unregister(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    this.pressedKeys.clear();
    this.jumpRequested = false;
  }

  public movementDirection(cameraForward: Vector3): Vector3 {
    // Na câmera Babylon, olhando para -Z, a direita da tela aponta para -X.
    const right = new Vector3(cameraForward.z, 0, -cameraForward.x);
    const direction = Vector3.Zero();

    if (this.pressedKeys.has("KeyW") || this.pressedKeys.has("ArrowUp")) {
      direction.addInPlace(cameraForward);
    }
    if (this.pressedKeys.has("KeyS") || this.pressedKeys.has("ArrowDown")) {
      direction.subtractInPlace(cameraForward);
    }
    if (this.pressedKeys.has("KeyA") || this.pressedKeys.has("ArrowLeft")) {
      direction.subtractInPlace(right);
    }
    if (this.pressedKeys.has("KeyD") || this.pressedKeys.has("ArrowRight")) {
      direction.addInPlace(right);
    }

    if (direction.lengthSquared() > 1) {
      direction.normalize();
    }

    return direction;
  }

  public consumeJumpRequest(): boolean {
    const requested = this.jumpRequested;
    this.jumpRequested = false;
    return requested;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (MOVEMENT_KEYS.has(event.code)) {
      event.preventDefault();
    }

    if (event.code === "Space" && !event.repeat) {
      this.jumpRequested = true;
    }

    this.pressedKeys.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (MOVEMENT_KEYS.has(event.code)) {
      event.preventDefault();
    }

    this.pressedKeys.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.pressedKeys.clear();
    this.jumpRequested = false;
  };
}
