import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { GroundMesh } from "@babylonjs/core/Meshes/groundMesh";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { Scene } from "@babylonjs/core/scene";
import { forestAssets, walkableSurfaces } from "./ForestLayout";
import { paintDirtTrails } from "./TerrainPaths";
import { terrainHeight } from "./TerrainHeight";
import { loadModel } from "../loadModel";

const GATE_Z = [11, -20, -50, -78] as const;

export class WorldBuilder {
  private readonly floorMaterial: StandardMaterial;
  private readonly soilOverlayMaterial: StandardMaterial;
  private readonly wallMaterial: StandardMaterial;
  private readonly soilMaterial: StandardMaterial;
  private readonly gates: Mesh[] = [];
  private readonly dividers: Mesh[] = [];

  public constructor(private readonly scene: Scene) {
    this.floorMaterial = this.createMaterial("floor-material", new Color3(0.67, 0.76, 0.64));
    this.floorMaterial.diffuseTexture = this.createGrassTexture();
    this.soilOverlayMaterial = this.createMaterial("soil-overlay-material", Color3.White());
    this.soilOverlayMaterial.diffuseTexture = this.createSoilTexture();
    this.soilOverlayMaterial.useAlphaFromDiffuseTexture = true;
    this.soilOverlayMaterial.specularColor = Color3.Black();
    this.wallMaterial = this.createMaterial("wall-material", new Color3(0.25, 0.20, 0.14));
    this.soilMaterial = this.createMaterial("soil-material", new Color3(0.22, 0.19, 0.15));
  }

  public build(): GroundMesh {
    const ground = this.createGround();
    this.createMapBoundary();
    this.createRegionDividers();
    return ground;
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
    const loaded = new Set<string>();
    let backdropTreeIndex = 0;
    for (const asset of forestAssets) {
      const path = "/models/forest/cenji/" + asset.file;
      const model = await loadModel(this.scene, path, false);
      if (model === null) {
        console.warn("Modelo da floresta não encontrado: " + path);
        continue;
      }
      loaded.add(asset.file);
      try {
        if (asset.file === "tree/TREE_07_Birch.glb") {
          for (const material of model.materials) {
            if (material.getClassName() === "PBRMaterial" && material.name.includes("Birch.")
              && !material.name.includes("Scar")) {
              (material as PBRMaterial).albedoColor = new Color3(0.38, 0.235, 0.145);
            }
          }
        }
        for (const [x, z, turn, variation, lean] of asset.places) {
          const scale = variation ?? 1;
          const visual = this.placeAsset(model, x, terrainHeight(x, z) - (asset.base ?? 0) * scale, z, turn, scale);
          visual.rotation.z = lean ?? 0;
          if (asset.solid !== undefined && !walkableSurfaces.some((surface) => surface.x === x && surface.z === z)) {
            const [width, height, depth] = asset.solid;
            const y = terrainHeight(x, z) + height * scale / 2;
            if (asset.file.startsWith("tree/") && !asset.file.includes("FallenLog")) {
              this.addTreeCollider(x, y, z, Math.max(width, depth) * scale, height * scale);
            } else {
              const collider = this.addStaticBox("forest-collider", width * scale, height * scale, depth * scale,
                x, y, z, this.wallMaterial);
              collider.rotation.y = turn;
              collider.isVisible = false;
            }
          }
          if (asset.blocksCamera === true) {
            const isTree = asset.file.startsWith("tree/");
            const isHero = asset.file.startsWith("hero/");
            const canopy = asset.file.includes("OakLarge") ? 7.5
              : asset.file.includes("PineLarge") ? 6 : isTree ? 5 : 0;
            const width = (isHero ? 9 : isTree ? canopy : asset.solid?.[0] ?? 2) * scale;
            const height = (isHero ? 10 : isTree ? 7 : asset.solid?.[1] ?? 2) * scale;
            const depth = (isHero ? 9 : isTree ? canopy : asset.solid?.[2] ?? 2) * scale;
            this.addCameraBlocker(x, terrainHeight(x, z) + height / 2, z, width, height, depth, visual);
          }
        }
        if (["tree/TREE_01_OakLarge.glb", "tree/TREE_04_PineLarge.glb", "tree/TREE_12_DeadForked.glb"]
          .includes(asset.file)) {
          this.placeBackdropTrees(model, backdropTreeIndex);
          backdropTreeIndex += 1;
        }
        if (asset.file === "tree/TREE_17_FallenLogMossy.glb") {
          this.decorateGates(model);
        }
        if (asset.file === "rock/ROCK_09_CliffSmall.glb") {
          this.decorateDividers(model);
        }
      } catch {
        console.warn("Modelo da floresta não pôde ser colocado: " + path);
      }
    }

    for (const surface of walkableSurfaces) {
      if (loaded.has(surface.file)) {
        const collider = this.addStaticBox("walkable-surface", surface.width, surface.top, surface.depth,
          surface.x, terrainHeight(surface.x, surface.z) + surface.top / 2, surface.z, this.soilMaterial);
        collider.rotation.y = surface.turn;
        collider.isVisible = false;
      }
    }
  }

  private placeBackdropTrees(model: AssetContainer, type: number): void {
    // Faixas fora do limite físico: só decoração, sem colisores nem bloqueadores de câmera.
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row += 1) {
        for (let along = 0; along < 10; along += 1) {
          if ((along + row) % 3 !== type % 3) continue;
          const x = side * (37 + row * 21 + type * 0.7);
          const z = -128 + along * 22 + (type % 2) * 7;
          this.placeAsset(model, x, terrainHeight(x, z), z, (along + type) * 0.8, 0.85 + row * 0.09);
        }
      }
    }
    for (const end of [-1, 1]) {
      for (let row = 0; row < 3; row += 1) {
        for (let across = 0; across < 8; across += 1) {
          if ((across + row) % 3 !== type % 3) continue;
          const x = -72 + across * 20 + (type % 2) * 7;
          const z = end < 0 ? -124 - row * 15 : 66 + row * 15;
          this.placeAsset(model, x, terrainHeight(x, z), z, (across + type) * 0.7, 0.9);
        }
      }
    }
  }

  private placeAsset(
    model: AssetContainer, x: number, y: number, z: number, turn: number, scale: number,
    parent?: TransformNode | Mesh
  ): TransformNode {
    const placement = new TransformNode("forest-placement", this.scene);
    if (parent !== undefined) {
      placement.parent = parent;
    }
    placement.position.set(x, y, z);
    placement.rotation.y = turn;
    placement.scaling.setAll(scale);
    const instance = model.instantiateModelsToScene();
    for (const root of instance.rootNodes) {
      root.parent = placement;
    }
    return placement;
  }

  private decorateGates(model: AssetContainer): void {
    for (const gate of this.gates) {
      this.placeAsset(model, 0, terrainHeight(0, gate.position.z) - gate.position.y, 0, 0, 1.6, gate);
      gate.isVisible = false;
    }
  }

  private decorateDividers(model: AssetContainer): void {
    for (const z of GATE_Z) {
      for (const x of [-26, -21, -16, -11, -6, 6, 11, 16, 21, 26]) {
        this.placeAsset(model, x, terrainHeight(x, z), z, x < 0 ? 0 : Math.PI, 1);
      }
    }
    for (const divider of this.dividers) {
      divider.isVisible = false;
    }
  }

  private createGround(): GroundMesh {
    // A malha visível também é o chão físico: a silhueta e a colisão coincidem.
    const ground = this.createGroundPatch("forest-floor", 200, 284, 0, -29, 160, true);
    const soil = this.createGroundPatch("forest-soil", 200, 284, 0, -29, 160, false);
    soil.material = this.soilOverlayMaterial;
    soil.position.y = 0.025;
    soil.isPickable = false;
    return ground;
  }

  private createGroundPatch(
    name: string, width: number, depth: number, x: number, z: number,
    subdivisions: number, playable: boolean
  ): GroundMesh {
    const ground = MeshBuilder.CreateGround(name, { width, height: depth, subdivisions, updatable: true }, this.scene);
    const positions = ground.getVerticesData(VertexBuffer.PositionKind);
    const normals = ground.getVerticesData(VertexBuffer.NormalKind);
    const indices = ground.getIndices();
    if (positions === null || normals === null || indices === null) {
      throw new Error("Não foi possível construir o relevo.");
    }
    for (let index = 0; index < positions.length; index += 3) {
      positions[index + 1] = terrainHeight(x + (positions[index] ?? 0), z + (positions[index + 2] ?? 0));
    }
    VertexData.ComputeNormals(positions, indices, normals);
    ground.updateVerticesData(VertexBuffer.PositionKind, positions);
    ground.updateVerticesData(VertexBuffer.NormalKind, normals);
    ground.position.set(x, 0, z);
    ground.refreshBoundingInfo();
    ground.updateCoordinateHeights();
    ground.material = this.floorMaterial;
    ground.checkCollisions = playable;
    ground.metadata = { collidable: playable, cameraBlocker: false };
    return ground;
  }

  private createMapBoundary(): void {
    for (const [name, width, depth, x, z] of [
      ["north-boundary", 60, 1, 0, -112],
      ["south-boundary", 60, 1, 0, 54],
      ["west-boundary", 1, 164, -30, -29],
      ["east-boundary", 1, 164, 30, -29]
    ] as const) {
      this.addStaticBox(name, width, 10, depth, x, 1, z, this.wallMaterial).isVisible = false;
    }
  }

  private createRegionDividers(): void {
    for (const [index, z] of GATE_Z.entries()) {
      const left = this.addStaticBox(`divider-${index}-left`, 26.5, 7, 1, -16.25, 1, z, this.wallMaterial);
      const right = this.addStaticBox(`divider-${index}-right`, 26.5, 7, 1, 16.25, 1, z, this.wallMaterial);
      this.dividers.push(left, right);
      const gate = this.addStaticBox(`gate-${index}`, 6, 7, 1, 0, 1, z, this.wallMaterial);
      this.gates.push(gate);
    }
  }

  private addCameraBlocker(
    x: number, y: number, z: number, width: number, height: number, depth: number,
    visual: TransformNode
  ): void {
    const mesh = MeshBuilder.CreateBox("camera-forest-blocker", { width, height, depth }, this.scene);
    mesh.position.set(x, y, z);
    mesh.isVisible = false;
    mesh.metadata = { cameraBlocker: true, visual };
  }

  private addTreeCollider(x: number, y: number, z: number, diameter: number, height: number): void {
    const collider = MeshBuilder.CreateCylinder("tree-trunk-collider", {
      diameter, height, tessellation: 12
    }, this.scene);
    collider.position.set(x, y, z);
    collider.isVisible = false;
    collider.checkCollisions = true;
    collider.metadata = { collidable: true, cameraBlocker: false };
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
    mesh.metadata = {
      collidable: true,
      cameraBlocker: name !== "ground" && name !== "forest-collider" && name !== "walkable-surface"
    };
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
    let seed = 2048;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    context.fillStyle = "#425d43";
    context.fillRect(0, 0, 256, 256);
    for (let index = 0; index < 1800; index += 1) {
      context.fillStyle = index % 3 === 0 ? "#66835a" : index % 3 === 1 ? "#2c4935" : "#7c9265";
      context.fillRect(random() * 256, random() * 256, 2, 3 + index % 4);
    }
    texture.update();
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.uScale = 60;
    texture.vScale = 100;
    return texture;
  }

  private createSoilTexture(): DynamicTexture {
    const width = 1024;
    const height = 1536;
    const texture = new DynamicTexture("forest-soil-texture", { width, height }, this.scene, false);
    texture.hasAlpha = true;
    const context = texture.getContext();
    let seed = 2026;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    context.clearRect(0, 0, width, height);

    // Manchas suaves de solo, musgo e grama evitam uma superfície verde uniforme.
    for (let index = 0; index < 650; index += 1) {
      const x = random() * width;
      const y = random() * height;
      const radius = 9 + random() * 30;
      const dirt = random() > 0.65;
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, dirt ? "rgba(103, 78, 50, 0.45)" : "rgba(25, 57, 34, 0.48)");
      gradient.addColorStop(1, "rgba(45, 62, 40, 0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    paintDirtTrails(context, width, height);

    for (const asset of forestAssets) {
      if (!asset.file.startsWith("tree/") || asset.file.includes("FallenLog") || asset.file.includes("Root")) continue;
      for (const [x, z] of asset.places) {
        const px = (x + 100) / 200 * width;
        const py = (113 - z) / 284 * height;
        const radius = asset.file.includes("Large") ? 30 : 20;
        const shade = context.createRadialGradient(px, py, 0, px, py, radius);
        shade.addColorStop(0, "rgba(5, 19, 12, 0.34)");
        shade.addColorStop(1, "rgba(5, 19, 12, 0)");
        context.fillStyle = shade;
        context.fillRect(px - radius, py - radius, radius * 2, radius * 2);
      }
    }

    for (let index = 0; index < 18000; index += 1) {
      const x = random() * width;
      const y = random() * height;
      context.fillStyle = index % 4 === 0 ? "rgba(130, 145, 100, 0.26)"
        : index % 4 === 1 ? "rgba(22, 43, 27, 0.30)"
          : index % 4 === 2 ? "rgba(117, 92, 57, 0.24)" : "rgba(81, 106, 67, 0.28)";
      context.fillRect(x, y, 1 + index % 2, 2 + index % 4);
    }
    texture.update();
    return texture;
  }
}
