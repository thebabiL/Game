import "@babylonjs/core/Collisions/collisionCoordinator";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { PlayerInput } from "./input/PlayerInput";
import { PlayerController } from "./player/PlayerController";
import { ThirdPersonCameraController } from "./camera/ThirdPersonCameraController";
import { LightingManager } from "./world/LightingManager";
import { WorldBuilder } from "./world/WorldBuilder";
import { LetterCollection } from "./LetterCollection";
import { regions } from "./data/words";
import { Sounds } from "./Sounds";

export class LetterExplorationGame {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly input: PlayerInput;
  private readonly player: PlayerController;
  private readonly cameraController: ThirdPersonCameraController;
  private readonly lightingManager: LightingManager;
  private readonly letters: LetterCollection;
  private readonly world: WorldBuilder;
  private readonly sounds = new Sounds();
  private regionIndex = 0;
  private lives = 3;
  private nextWordTimer: number | null = null;
  private resetTimer: number | null = null;

  public constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      adaptToDeviceRatio: true
    });

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.0069, 0.0092, 0.0161, 1);
    this.scene.collisionsEnabled = true;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor.set(0.0069, 0.0092, 0.0161);
    this.scene.fogDensity = 0.018;

    this.world = new WorldBuilder(this.scene);
    this.world.build();
    void this.world.loadForest();

    this.player = new PlayerController(this.scene);
    void this.player.loadRobot();
    this.input = new PlayerInput();
    this.cameraController = new ThirdPersonCameraController(this.scene, canvas);
    this.lightingManager = new LightingManager(this.scene);

    this.scene.activeCamera = this.cameraController.camera;

    const wordDisplay = document.querySelector<HTMLElement>("#current-word");
    const feedback = document.querySelector<HTMLElement>("#feedback");
    const livesDisplay = document.querySelector<HTMLElement>("#lives");
    if (wordDisplay === null || feedback === null || livesDisplay === null) {
      throw new Error("Interface da palavra não foi encontrada.");
    }
    this.letters = new LetterCollection(this.scene, wordDisplay, feedback, (result) => {
      this.sounds.play(result);
      if (result === "wrong") {
        this.loseLife();
      }
    });
    this.letters.startWord(regions[0].word, regions[0].letters);
    this.setupScreens();
  }

  public start(): void {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("beforeunload", this.handleBeforeUnload, { once: true });

    this.engine.runRenderLoop(() => {
      const deltaSeconds = Math.min(this.engine.getDeltaTime() / 1000, 0.05);

      this.player.updateMovement(this.input.movementDirection(this.cameraController.forwardDirection()), deltaSeconds);

      if (this.input.consumeJumpRequest()) {
        this.player.jump();
      }

      const playerPosition = this.player.position();
      this.cameraController.update(playerPosition, deltaSeconds);
      this.lightingManager.follow(playerPosition);
      if (this.resetTimer === null && this.letters.update(playerPosition)) {
        this.finishWord();
      }

      this.scene.render();
    });
  }

  private readonly handleResize = (): void => {
    this.engine.resize();
  };

  private setupScreens(): void {
    const startScreen = document.querySelector<HTMLElement>("#start-screen");
    const instructionsScreen = document.querySelector<HTMLElement>("#instructions-screen");
    const playButton = document.querySelector<HTMLButtonElement>("#play-button");
    const readyButton = document.querySelector<HTMLButtonElement>("#ready-button");
    const replayButton = document.querySelector<HTMLButtonElement>("#replay-button");
    if (!startScreen || !instructionsScreen || !playButton || !readyButton || !replayButton) {
      throw new Error("Telas do jogo não foram encontradas.");
    }

    playButton.addEventListener("click", () => {
      startScreen.classList.add("hidden");
      instructionsScreen.classList.remove("hidden");
      this.sounds.startAmbient();
    });
    readyButton.addEventListener("click", () => {
      instructionsScreen.classList.add("hidden");
      this.input.register();
      this.cameraController.enableControls();
    });
    replayButton.addEventListener("click", () => window.location.reload());
  }

  private loseLife(): void {
    this.lives -= 1;
    const livesDisplay = document.querySelector<HTMLElement>("#lives");
    if (livesDisplay !== null) {
      livesDisplay.textContent = `Vidas: ${this.lives}`;
    }
    if (this.lives > 0) {
      return;
    }

    this.input.unregister();
    const feedback = document.querySelector<HTMLElement>("#feedback");
    if (feedback !== null) {
      feedback.textContent = "Você perdeu todas as vidas!";
    }
    this.resetTimer = window.setTimeout(() => this.resetPhase(), 1300);
  }

  private resetPhase(): void {
    if (this.nextWordTimer !== null) {
      window.clearTimeout(this.nextWordTimer);
      this.nextWordTimer = null;
    }
    this.world.resetGates();
    this.regionIndex = 0;
    this.lives = 3;
    this.player.reset();
    this.cameraController.reset();
    this.cameraController.update(this.player.position(), 0.016);
    this.letters.startWord(regions[0].word, regions[0].letters);
    const regionLabel = document.querySelector<HTMLElement>("#region-label");
    const livesDisplay = document.querySelector<HTMLElement>("#lives");
    if (regionLabel !== null) {
      regionLabel.textContent = `REGIÃO 1 DE ${regions.length}`;
    }
    if (livesDisplay !== null) {
      livesDisplay.textContent = `Vidas: ${this.lives}`;
    }
    this.resetTimer = null;
    this.input.register();
  }

  private finishWord(): void {
    const nextRegion = regions[this.regionIndex + 1];
    if (nextRegion === undefined) {
      this.input.unregister();
      this.cameraController.disableControls();
      this.sounds.stopAmbient();
      this.sounds.play("complete");
      document.querySelector<HTMLElement>("#end-screen")?.classList.remove("hidden");
      return;
    }

    this.world.openGate(this.regionIndex);
    this.regionIndex += 1;
    this.nextWordTimer = window.setTimeout(() => {
      this.letters.startWord(nextRegion.word, nextRegion.letters);
      const regionLabel = document.querySelector<HTMLElement>("#region-label");
      if (regionLabel !== null) {
        regionLabel.textContent = `REGIÃO ${this.regionIndex + 1} DE ${regions.length}`;
      }
      this.nextWordTimer = null;
    }, 1300);
  }

  private readonly handleBeforeUnload = (): void => {
    if (this.nextWordTimer !== null) {
      window.clearTimeout(this.nextWordTimer);
    }
    if (this.resetTimer !== null) {
      window.clearTimeout(this.resetTimer);
    }
    this.input.unregister();
    this.sounds.stopAmbient();
    this.cameraController.dispose();
    window.removeEventListener("resize", this.handleResize);
    this.scene.dispose();
    this.engine.dispose();
  };
}
