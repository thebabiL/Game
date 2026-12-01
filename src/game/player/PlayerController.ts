import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Ray } from "@babylonjs/core/Culling/ray";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { GroundMesh } from "@babylonjs/core/Meshes/groundMesh";
import { GameConfig } from "../config/GameConfig";
import type { SpawnPoint } from "../data/words";
import { loadModel } from "../loadModel";
import { PlayerAnimationController } from "./PlayerAnimationController";

export class PlayerController {
  private readonly collider: Mesh;
  private readonly motion: TransformNode;
  private readonly animations: PlayerAnimationController;
  private readonly placeholder: TransformNode;
  private visual: TransformNode | null = null;
  private movingSpeed = 0;
  private facing = Math.PI;
  private verticalVelocity = 0;

  public constructor(private readonly scene: Scene, private readonly ground: GroundMesh) {
    this.collider = this.createCollider();
    this.motion = new TransformNode("robot-motion", this.scene);
    this.motion.parent = this.collider;
    this.animations = new PlayerAnimationController(this.motion, GameConfig.player.speed);
    this.placeholder = this.createPlaceholderModel();
  }

  public async loadRobot(): Promise<void> {
    const model = await loadModel(this.scene, GameConfig.player.modelPath);
    if (model === null) {
      return;
    }

    try {
      const robot = model.instantiateModelsToScene();
      if (robot.rootNodes.length === 0) {
        throw new Error("modelo vazio");
      }

      const visual = new TransformNode("robot-visual", this.scene);
      visual.parent = this.motion;
      visual.position.set(
        GameConfig.player.modelOffset.x,
        GameConfig.player.modelOffset.y,
        GameConfig.player.modelOffset.z
      );
      visual.scaling.setAll(GameConfig.player.modelScale);
      visual.rotation.y = Math.PI;
      for (const root of robot.rootNodes) {
        root.parent = visual;
      }
      this.visual = visual;
      this.animations.setWalkAnimation(
        robot.animationGroups.find((group) => group.name.includes("BOBO 1 ANDAR")) ?? null
      );
      this.placeholder.setEnabled(false);
    } catch {
      console.warn(`Modelo externo não pôde ser exibido: ${GameConfig.player.modelPath}`);
    }
  }

  public position(): Vector3 {
    return this.collider.position.clone();
  }

  public reset(start: SpawnPoint = GameConfig.player.startPosition): void {
    this.collider.position.set(
      start.x,
      this.ground.getHeightAtCoordinates(start.x, start.z) + start.y,
      start.z
    );
    this.verticalVelocity = 0;
    this.facing = Math.PI;
    this.movingSpeed = 0;
    this.animations.reset();
    if (this.visual !== null) {
      this.visual.rotation.y = this.facing;
    }
    this.placeholder.rotation.y = this.facing;
  }

  public updateMovement(inputDirection: Vector3, deltaSeconds: number): void {
    const walking = inputDirection.lengthSquared() > 0;
    if (walking) {
      this.facing = Math.atan2(inputDirection.x, inputDirection.z);
    }
    if (this.visual !== null) {
      this.visual.rotation.y = this.facing;
    }
    this.placeholder.rotation.y = this.facing;
    const horizontalDisplacement = inputDirection.scale(GameConfig.player.speed * deltaSeconds);
    const previousX = this.collider.position.x;
    const previousZ = this.collider.position.z;
    const groundedBeforeMove = this.isGrounded();
    const groundHere = this.ground.getHeightAtCoordinates(this.collider.position.x, this.collider.position.z);
    const onTerrain = Math.abs(this.collider.position.y - GameConfig.player.height / 2 - groundHere) < 0.18;
    if (groundedBeforeMove && onTerrain && this.verticalVelocity <= 0) {
      const nextGround = this.ground.getHeightAtCoordinates(
        this.collider.position.x + horizontalDisplacement.x,
        this.collider.position.z + horizontalDisplacement.z
      );
      const rise = nextGround - groundHere;
      if (rise > 0 && rise < 0.22) {
        this.collider.moveWithCollisions(new Vector3(0, rise + 0.01, 0));
      }
    }
    this.collider.moveWithCollisions(horizontalDisplacement);
    this.movingSpeed = Math.hypot(this.collider.position.x - previousX,
      this.collider.position.z - previousZ) / Math.max(deltaSeconds, 0.001);

    if (groundedBeforeMove && this.verticalVelocity <= 0) {
      const surface = this.surfaceHeight();
      const correction = surface + GameConfig.player.height / 2 + 0.01 - this.collider.position.y;
      if (correction >= -0.36 && correction <= 0.22) {
        this.collider.position.y += correction;
        this.verticalVelocity = 0;
        return;
      }
    }

    if (this.isGrounded() && this.verticalVelocity < 0) {
      this.verticalVelocity = 0;
    }

    this.verticalVelocity -= GameConfig.player.gravity * deltaSeconds;
    this.collider.moveWithCollisions(new Vector3(0, this.verticalVelocity * deltaSeconds, 0));

    if (this.isGrounded() && this.verticalVelocity < 0) {
      this.verticalVelocity = 0;
    }
  }

  public jump(): void {
    if (this.isGrounded()) {
      this.verticalVelocity = GameConfig.player.jumpVelocity;
    }
  }

  public updateVisual(deltaSeconds: number): void {
    this.animations.update(deltaSeconds, this.movingSpeed, this.verticalVelocity, this.isGrounded());
  }

  public reactCollect(): void { this.animations.react("collect"); }
  public reactHit(): void {
    this.movingSpeed = 0;
    this.animations.react("hit");
  }
  public stopMovementVisual(): void {
    this.movingSpeed = 0;
    this.animations.halt();
  }

  private createCollider(): Mesh {
    const collider = MeshBuilder.CreateBox(
      "player-collider",
      {
        width: GameConfig.player.radius * 2,
        height: GameConfig.player.height,
        depth: GameConfig.player.radius * 2
      },
      this.scene
    );

    collider.position.set(
      GameConfig.player.startPosition.x,
      this.ground.getHeightAtCoordinates(GameConfig.player.startPosition.x, GameConfig.player.startPosition.z)
        + GameConfig.player.startPosition.y,
      GameConfig.player.startPosition.z
    );
    collider.isVisible = false;
    collider.checkCollisions = true;
    collider.ellipsoid = new Vector3(
      GameConfig.player.radius,
      GameConfig.player.height / 2,
      GameConfig.player.radius
    );
    collider.ellipsoidOffset = Vector3.Zero();

    return collider;
  }

  private createPlaceholderModel(): TransformNode {
    const placeholder = new TransformNode("player-placeholder", this.scene);
    placeholder.parent = this.motion;
    const bodyMaterial = new StandardMaterial("player-material", this.scene);
    bodyMaterial.diffuseColor = new Color3(0.80, 0.82, 0.86);
    bodyMaterial.ambientColor = bodyMaterial.diffuseColor.scale(0.12);
    bodyMaterial.specularColor = Color3.White().scale(0.08);

    const body = MeshBuilder.CreateBox(
      "player-body",
      { width: 0.76, height: 1.24, depth: 0.56 },
      this.scene
    );
    body.material = bodyMaterial;
    body.parent = placeholder;
    body.position.set(0, -0.08, 0);

    const head = MeshBuilder.CreateSphere(
      "player-head",
      { diameter: 0.72, segments: 16 },
      this.scene
    );
    head.material = bodyMaterial;
    head.parent = placeholder;
    head.position.set(0, 0.75, 0);
    return placeholder;
  }

  private isGrounded(): boolean {
    const feet = this.collider.position.y - GameConfig.player.height / 2;
    const gap = feet - this.surfaceHeight();
    return gap >= -0.1 && gap <= 0.16;
  }

  private surfaceHeight(): number {
    const rayOrigin = this.collider.position.add(new Vector3(0, 0.05, 0));
    const rayLength = GameConfig.player.height / 2 + 0.28;
    const ray = new Ray(rayOrigin, Vector3.Down(), rayLength);

    const hit = this.scene.pickWithRay(ray, (mesh: AbstractMesh) => {
      return mesh !== this.collider && mesh !== this.ground && mesh.metadata?.["collidable"] === true;
    });

    const groundHeight = this.ground.getHeightAtCoordinates(this.collider.position.x, this.collider.position.z);
    return hit?.hit === true && hit.pickedPoint !== null
      ? Math.max(groundHeight, hit.pickedPoint.y)
      : groundHeight;
  }
}
