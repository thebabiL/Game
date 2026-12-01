import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Ray } from "@babylonjs/core/Culling/ray";
import type { Scene } from "@babylonjs/core/scene";
import type { LetterPosition } from "./data/words";
import { terrainHeight } from "./world/TerrainHeight";
import { WordProgress } from "./WordProgress";

const COLLECTION_DISTANCE = 1.5;

export class LetterCollection {
  private readonly letters: { letter: string; mesh: Mesh }[] = [];
  private readonly progress = new WordProgress();
  private lastWrongLetter: Mesh | null = null;

  public constructor(
    private readonly scene: Scene,
    private readonly wordDisplay: HTMLElement,
    private readonly feedback: HTMLElement,
    private readonly onFeedback: (result: "correct" | "wrong" | "word") => void
  ) {}

  public startWord(word: string, positions: readonly LetterPosition[]): void {
    for (const pickup of this.letters) {
      pickup.mesh.dispose(false, true);
    }
    this.letters.length = 0;
    this.progress.start(word);
    this.lastWrongLetter = null;
    this.feedback.textContent = "Encontre as letras na ordem correta.";
    this.feedback.className = "feedback";

    for (const position of positions) {
      const mesh = this.createLetter(position);
      this.letters.push({ letter: position.letter, mesh });
    }
    this.updateWordDisplay();
  }

  public update(playerPosition: Vector3): boolean {
    if (this.progress.isComplete()) {
      return false;
    }

    for (const pickup of this.letters) {
      const distance = Vector3.Distance(playerPosition, pickup.mesh.position);
      if (pickup.mesh.material instanceof StandardMaterial) {
        pickup.mesh.material.alpha = Math.max(0, Math.min(1, (16 - distance) / 10));
      }
      if (distance > COLLECTION_DISTANCE) {
        if (this.lastWrongLetter === pickup.mesh) {
          this.lastWrongLetter = null;
        }
        continue;
      }

      // A proximidade não coleta uma letra através de troncos, rochas ou portões.
      const direction = pickup.mesh.position.subtract(playerPosition).normalize();
      const obstacle = this.scene.pickWithRay(new Ray(playerPosition, direction, distance),
        (mesh) => mesh.metadata?.["collidable"] === true);
      if (obstacle?.hit === true && obstacle.distance < distance - 0.12) {
        continue;
      }

      const result = this.progress.collect(pickup.letter);
      if (result === "wrong") {
        if (this.lastWrongLetter !== pickup.mesh) {
          this.feedback.textContent = `Agora procure a letra ${this.progress.expected()}.`;
          this.feedback.className = "feedback wrong";
          this.lastWrongLetter = pickup.mesh;
          this.onFeedback("wrong");
        }
        return false;
      }

      pickup.mesh.dispose(false, true);
      this.letters.splice(this.letters.indexOf(pickup), 1);
      this.lastWrongLetter = null;
      this.updateWordDisplay();

      if (result === "complete") {
        this.feedback.textContent = "Palavra completa!";
        this.feedback.className = "feedback correct";
        this.onFeedback("word");
        return true;
      }

      this.feedback.textContent = "Letra correta!";
      this.feedback.className = "feedback correct";
      this.onFeedback("correct");
      return false;
    }

    return false;
  }

  private createLetter(position: LetterPosition): Mesh {
    const plane = MeshBuilder.CreatePlane(`letter-${position.letter}`, { size: 1.45 }, this.scene);
    plane.position.set(position.x, position.y + terrainHeight(position.x, position.z), position.z);
    plane.billboardMode = Mesh.BILLBOARDMODE_Y;

    const texture = new DynamicTexture(`letter-texture-${position.letter}`, 256, this.scene, true);
    texture.hasAlpha = true;
    texture.drawText(position.letter, null, null, "bold 180px Arial", "#fff4c9", "transparent", true);

    const material = new StandardMaterial(`letter-material-${position.letter}`, this.scene);
    material.diffuseTexture = texture;
    material.diffuseColor = new Color3(0.75, 0.72, 0.58);
    material.emissiveColor = new Color3(0.06, 0.05, 0.025);
    material.backFaceCulling = false;
    material.useAlphaFromDiffuseTexture = true;
    plane.material = material;
    return plane;
  }

  private updateWordDisplay(): void {
    this.wordDisplay.replaceChildren();
    this.wordDisplay.classList.toggle("long-word", this.progress.letters().length > 8);
    for (const [index, letter] of [...this.progress.letters()].entries()) {
      const span = document.createElement("span");
      span.textContent = letter;
      span.className = index < this.progress.foundCount() ? "found" : "";
      this.wordDisplay.append(span);
    }
  }
}
