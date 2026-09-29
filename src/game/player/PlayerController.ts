import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Ray } from "@babylonjs/core/Culling/ray";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { Scene } from "@babylonjs/core/scene";
import { GameConfig } from "../config/GameConfig";
import { loadModel } from "../loadModel";

export class PlayerController {
  private readonly collider: Mesh;
  private readonly placeholder: TransformNode;
  private visual: TransformNode | null = null;
  private walkAnimation: AnimationGroup | null = null;
  private wasWalking = false;
  private facing = Math.PI;
  private verticalVelocity = 0;

  public constructor(private readonly scene: Scene) {
    this.collider = this.createCollider();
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
      visual.parent = this.collider;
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
      this.walkAnimation = robot.animationGroups.find((group) => group.name.includes("BOBO 1 ANDAR")) ?? null;
      this.placeholder.setEnabled(false);
    } catch {
      console.warn(`Modelo externo não pôde ser exibido: ${GameConfig.player.modelPath}`);
    }
  }

  public position(): Vector3 {
    return this.collider.position.clone();
  }

  public reset(): void {
    this.collider.position.set(
      GameConfig.player.startPosition.x,
      GameConfig.player.startPosition.y,
      GameConfig.player.startPosition.z
    );
    this.verticalVelocity = 0;
    this.facing = Math.PI;
    this.wasWalking = false;
    this.walkAnimation?.stop();
    this.walkAnimation?.reset();
    if (this.visual !== null) {
      this.visual.rotation.y = this.facing;
    }
  }

  public updateMovement(inputDirection: Vector3, deltaSeconds: number): void {
    const walking = inputDirection.lengthSquared() > 0;
    if (walking !== this.wasWalking && this.walkAnimation !== null) {
      if (walking) {
        this.walkAnimation.start(true);
      } else {
        this.walkAnimation.stop();
        this.walkAnimation.reset();
      }
    }
    this.wasWalking = walking;
    if (walking) {
      this.facing = Math.atan2(inputDirection.x, inputDirection.z);
    }
    if (this.visual !== null) {
      this.visual.rotation.y = this.facing;
    }
    const horizontalDisplacement = inputDirection.scale(GameConfig.player.speed * deltaSeconds);
    this.collider.moveWithCollisions(horizontalDisplacement);

    const groundedBeforeVerticalMove = this.isGrounded();
    if (groundedBeforeVerticalMove && this.verticalVelocity < 0) {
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
      GameConfig.player.startPosition.y,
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
    placeholder.parent = this.collider;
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
    const rayOrigin = this.collider.position.add(new Vector3(0, 0.05, 0));
    const rayLength = GameConfig.player.height / 2 + 0.18;
    const ray = new Ray(rayOrigin, Vector3.Down(), rayLength);

    const hit = this.scene.pickWithRay(ray, (mesh: AbstractMesh) => {
      return mesh !== this.collider && mesh.metadata?.["collidable"] === true;
    });

    return hit?.hit === true;
  }
}
