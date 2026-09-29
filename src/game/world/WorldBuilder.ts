import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { GameConfig } from "../config/GameConfig";
import { loadModel } from "../loadModel";

export class WorldBuilder {
  private readonly floorMaterial: StandardMaterial;
  private readonly wallMaterial: StandardMaterial;
  private readonly platformMaterial: StandardMaterial;
  private readonly gates: Mesh[] = [];

  public constructor(private readonly scene: Scene) {
    this.floorMaterial = this.createMaterial("floor-material", new Color3(0.72, 0.86, 0.70));
    this.floorMaterial.diffuseTexture = this.createGrassTexture();
    this.wallMaterial = this.createMaterial("wall-material", new Color3(0.25, 0.20, 0.14));
    this.platformMaterial = this.createMaterial("platform-material", new Color3(0.34, 0.35, 0.32));
  }

  public build(): void {
    this.createGround();
    this.createMapBoundary();
    this.createRegionDividers();
    this.createObstacles();
  }

  public openGate(index: number): void {
    this.gates[index]?.setEnabled(false);
  }

  public resetGates(): void {
    for (const gate of this.gates) {
      gate.setEnabled(true);
    }
  }

  public async loadForest(): Promise<void> {
    let loadedAnyModel = false;
    for (const asset of GameConfig.forest) {
      const model = await loadModel(this.scene, asset.path, false);
      if (model === null) {
        continue;
      }
      loadedAnyModel = true;

      try {
        for (const [x, z, turn, variation] of asset.positions) {
          const scale = asset.scale * variation;
          const placement = new TransformNode("forest-placement", this.scene);
          placement.position.set(x, asset.bottom * scale, z);
          placement.rotation.y = turn;
          placement.scaling.setAll(scale);
          const instance = model.instantiateModelsToScene();
          for (const root of instance.rootNodes) {
            root.parent = placement;
          }

          if (asset.collision !== null) {
            const collider = this.addStaticBox(
              "forest-collider", asset.collision.width * scale, asset.collision.height * scale,
              asset.collision.depth * scale, x, asset.collision.height * scale / 2, z, this.wallMaterial
            );
            collider.isVisible = false;
            if (asset.path !== "/models/forest/rock_1.glb") {
              const cameraBlocker = MeshBuilder.CreateBox(
                "camera-tree-blocker",
                {
                  width: asset.collision.width * scale * 4,
                  height: 8 * scale,
                  depth: asset.collision.depth * scale * 4
                },
                this.scene
              );
              cameraBlocker.position.set(x, 4 * scale, z);
              cameraBlocker.isVisible = false;
              cameraBlocker.metadata = { cameraBlocker: true };
            }
          } else if (asset.path === "/models/forest/rock_2.glb") {
            const cameraBlocker = MeshBuilder.CreateBox(
              "camera-rock-blocker",
              { width: 3.4 * variation, height: 3.2 * variation, depth: 2.8 * variation },
              this.scene
            );
            cameraBlocker.position.set(x, 1.6 * variation, z);
            cameraBlocker.isVisible = false;
            cameraBlocker.metadata = { cameraBlocker: true };
          }
        }

        for (const name of asset.placeholders) {
          const placeholder = this.scene.getMeshByName(name);
          if (placeholder !== null) {
            placeholder.isVisible = false;
          }
        }
      } catch {
        console.warn(`Modelo da floresta não pôde ser colocado no cenário: ${asset.path}`);
      }
    }

    if (!loadedAnyModel) {
      console.warn("Modelos da floresta não encontrados; cenário provisório mantido.");
    }
  }

  private createGround(): void {
    this.addStaticBox("ground", 44, 1, 162, 0, -0.5, -29, this.floorMaterial);
  }

  private createMapBoundary(): void {
    this.addStaticBox("north-boundary", 44, 4, 1, 0, 2, -110, this.wallMaterial);
    this.addStaticBox("south-boundary", 44, 4, 1, 0, 2, 52, this.wallMaterial);
    this.addStaticBox("west-boundary", 1, 4, 162, -22, 2, -29, this.wallMaterial);
    this.addStaticBox("east-boundary", 1, 4, 162, 22, 2, -29, this.wallMaterial);
  }

  private createRegionDividers(): void {
    for (const [index, z] of [11, -20, -50, -78].entries()) {
      this.addStaticBox(`divider-${index}-left`, 19, 3, 1, -12.5, 1.5, z, this.wallMaterial);
      this.addStaticBox(`divider-${index}-right`, 19, 3, 1, 12.5, 1.5, z, this.wallMaterial);
      const gate = this.addStaticBox(`gate-${index}`, 6, 2.5, 1, 0, 1.25, z, this.wallMaterial);
      this.gates.push(gate);
    }
  }

  private createObstacles(): void {
    this.addStaticBox("first-rock", 3, 1, 2, 0, 0.5, 31, this.platformMaterial);
    this.addStaticBox("second-rock", 4, 1.2, 3, -1, 0.6, 2, this.platformMaterial);
    this.addStaticBox("fallen-log", 5, 0.9, 1.3, 3, 0.45, -8, this.wallMaterial);
    this.addStaticBox("third-rock", 4, 1.4, 3, -2, 0.7, -29, this.platformMaterial);
    this.addStaticBox("third-log", 6, 0.9, 1.3, -4, 0.45, -38, this.wallMaterial);
    this.addStaticBox("fourth-rock", 4, 1.1, 3, 0, 0.55, -62, this.platformMaterial);
    this.addStaticBox("fifth-rock", 4, 1.2, 3, 1, 0.6, -94, this.platformMaterial);
    this.addStaticBox("fourth-log", 5, 0.9, 1.3, 3, 0.45, -60, this.wallMaterial);
    this.addStaticBox("fifth-log", 5, 0.9, 1.3, -4, 0.45, -95, this.wallMaterial);

    this.addStaticBox("high-platform", 7, 1.2, 6, 8, 0.6, -34, this.platformMaterial);
    const ramp = this.addStaticBox("high-platform-ramp", 4, 0.25, 8, 8, 0.6, -27, this.platformMaterial);
    ramp.rotation.x = 0.14;
  }

  private addStaticBox(
    name: string,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: StandardMaterial
  ): Mesh {
    const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, this.scene);
    mesh.position.set(x, y, z);
    mesh.material = material;
    mesh.checkCollisions = true;
    mesh.metadata = { collidable: true, cameraBlocker: name !== "ground" && name !== "forest-collider" };
    return mesh;
  }

  private createMaterial(name: string, color: Color3): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.diffuseColor = color;
    material.ambientColor = color.scale(0.10);
    material.specularColor = Color3.White().scale(0.05);
    material.specularPower = 8;
    return material;
  }

  private createGrassTexture(): DynamicTexture {
    const texture = new DynamicTexture("grass-texture", 256, this.scene, false);
    const context = texture.getContext();
    context.fillStyle = "#536d4b";
    context.fillRect(0, 0, 256, 256);
    for (let index = 0; index < 1000; index += 1) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      context.fillStyle = index % 3 === 0 ? "#678257" : index % 3 === 1 ? "#405b3e" : "#799065";
      context.fillRect(x, y, 2, 4 + index % 4);
    }
    texture.update();
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.uScale = 16;
    texture.vScale = 58;
    return texture;
  }
}
