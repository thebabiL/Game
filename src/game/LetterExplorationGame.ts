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
import { buildCustomPhases, phases, regionStarts } from "./data/words";
import type { PhaseConfig } from "./data/words";
import { assignLetters } from "./LetterSpawnManager";
import { GameTimer } from "./GameTimer";
import { GameProgressStorage } from "./GameProgressStorage";
import { GameMenuController } from "./GameMenuController";
import { Sounds } from "./Sounds";
import { createNightSky } from "./world/NightSky";

type GameState = "menu" | "playing" | "paused" | "transition" | "phaseComplete" | "gameOver";

export class LetterExplorationGame {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly input: PlayerInput;
  private readonly player: PlayerController;
  private readonly cameraController: ThirdPersonCameraController;
  private readonly lightingManager: LightingManager;
  private readonly letters: LetterCollection;
  private readonly world: WorldBuilder;
  private readonly ui: GameMenuController;
  private readonly sounds = new Sounds();
  private readonly timer = new GameTimer();
  private readonly progress = new GameProgressStorage(phases.length);
  private activePhases: readonly PhaseConfig[];
  private state: GameState = "menu";
  private phaseIndex = 0;
  private lives = 3;
  private transitionTimer: number | null = null;

  public constructor(canvas: HTMLCanvasElement) {
    this.activePhases = this.resolvePhases();
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false, stencil: true, adaptToDeviceRatio: true
    });
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.012, 0.025, 0.055, 1);
    this.scene.collisionsEnabled = true;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor.set(0.025, 0.045, 0.065);
    this.scene.fogDensity = 0.0085;
    createNightSky(this.scene);

    this.world = new WorldBuilder(this.scene);
    const ground = this.world.build();
    const forestReady = this.world.loadForest();
    this.player = new PlayerController(this.scene, ground);
    const robotReady = this.player.loadRobot();
    this.input = new PlayerInput();
    this.cameraController = new ThirdPersonCameraController(this.scene, canvas);
    this.lightingManager = new LightingManager(this.scene);
    this.scene.activeCamera = this.cameraController.camera;

    const wordDisplay = document.querySelector<HTMLElement>("#current-word");
    const feedback = document.querySelector<HTMLElement>("#feedback");
    if (wordDisplay === null || feedback === null) throw new Error("Interface da palavra não encontrada.");
    this.letters = new LetterCollection(this.scene, wordDisplay, feedback, (result) => {
      if (this.state !== "playing") return;
      this.sounds.play(result);
      if (result === "wrong") {
        this.player.reactHit();
        this.loseLife("Letra incorreta!");
      } else {
        this.player.reactCollect();
      }
    });
    this.sounds.applySettings(this.progress.get());
    this.ui = new GameMenuController({
      newGame: () => this.startPhase(0),
      continueGame: () => this.startPhase(this.progress.get().nextPhase - 1),
      selectPhase: (index) => this.startPhase(index),
      resume: () => this.resume(),
      restart: () => this.beginAttempt(),
      mainMenu: () => this.mainMenu(),
      nextPhase: () => this.startPhase(this.phaseIndex + 1),
      pause: () => this.pause(),
      audioChanged: (settings) => {
        this.progress.setAudio(settings);
        this.sounds.applySettings(settings);
      },
      openPhases: () => {
        this.mainMenu();
        this.ui.renderPhases(this.activePhases, this.progress.get());
      },
      saveWords: (words) => {
        this.progress.setCustomWords(words);
        this.refreshWordList();
      },
      useDefaultWords: () => {
        this.progress.useDefaultWords();
        this.refreshWordList();
      }
    }, this.progress.get());
    this.ui.setWordList(this.progress.get().wordMode, this.progress.get().customWords, this.activePhases.length);
    void Promise.allSettled([forestReady, robotReady]).then(() => {
      this.ui.assetsReady();
      this.ui.setContinueAvailable(this.progress.get().nextPhase <= this.activePhases.length);
    });
  }

  public start(): void {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("beforeunload", this.handleBeforeUnload, { once: true });
    window.addEventListener("keydown", this.handleEscape);
    this.engine.runRenderLoop(() => {
      const elapsedSeconds = this.engine.getDeltaTime() / 1000;
      const deltaSeconds = Math.min(elapsedSeconds, 0.05);
      if (this.state === "playing") {
        this.player.updateMovement(this.input.movementDirection(this.cameraController.forwardDirection()), deltaSeconds);
        if (this.input.consumeJumpRequest()) this.player.jump();
        const playerPosition = this.player.position();
        this.cameraController.update(playerPosition, deltaSeconds);
        this.lightingManager.follow(playerPosition);
        if (this.letters.update(playerPosition)) this.finishPhase();
        if (this.state === "playing" && this.timer.tick(elapsedSeconds)) {
          this.sounds.play("wrong");
          this.player.reactHit();
          this.loseLife("Tempo esgotado!");
        }
        this.ui.setTime(this.timer.remaining());
      }
      if (this.state !== "menu" && this.state !== "paused" && this.state !== "gameOver") {
        this.player.updateVisual(deltaSeconds);
      }
      this.scene.render();
    });
  }

  private startPhase(index: number): void {
    const phase = this.activePhases[index];
    if (phase === undefined || phase.id > this.progress.get().highestUnlockedPhase) return;
    this.phaseIndex = index;
    this.lives = 3;
    this.beginAttempt();
  }

  private beginAttempt(): void {
    if (this.transitionTimer !== null) {
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    const phase = this.activePhases[this.phaseIndex];
    if (phase === undefined) return;
    this.input.unregister();
    this.cameraController.disableControls();
    this.world.resetGates();
    this.player.reset(regionStarts[phase.regionIndex]);
    this.cameraController.reset();
    this.cameraController.update(this.player.position(), 0.016);
    this.lightingManager.follow(this.player.position());
    const seed = Math.floor(Math.random() * 4294967296);
    this.letters.startWord(phase.word, assignLetters(phase, seed));
    this.timer.start(phase.timeLimitSeconds);
    this.ui.setPhase(phase, this.activePhases.length, this.lives);
    this.state = "playing";
    this.ui.show("none");
    this.input.register();
    this.cameraController.enableControls();
    this.sounds.startAmbient();
  }

  private finishPhase(): void {
    if (this.state !== "playing") return;
    const phase = this.activePhases[this.phaseIndex];
    if (phase === undefined) return;
    this.state = "phaseComplete";
    this.timer.stop();
    this.input.unregister();
    this.cameraController.disableControls();
    this.player.stopMovementVisual();
    this.progress.complete(phase.id);
    const next = this.activePhases[this.phaseIndex + 1];
    if (next === undefined) {
      this.sounds.stopAmbient();
      this.sounds.play("complete");
    }
    this.ui.phaseCompleted(phase, next);
  }

  private loseLife(message: string): void {
    if (this.state !== "playing") return;
    this.state = "transition";
    this.timer.stop();
    this.input.unregister();
    this.cameraController.disableControls();
    this.lives -= 1;
    this.ui.setLives(this.lives);
    this.ui.setFeedback(message);
    this.transitionTimer = window.setTimeout(() => {
      this.transitionTimer = null;
      if (this.lives > 0) {
        this.beginAttempt();
      } else {
        this.phaseIndex = 0;
        this.lives = 3;
        this.state = "gameOver";
        this.sounds.stopAmbient();
        this.ui.show("gameOver");
      }
    }, 1100);
  }

  private pause(): void {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.timer.pause();
    this.input.unregister();
    this.cameraController.disableControls();
    this.player.stopMovementVisual();
    this.ui.show("pause");
  }

  private resume(): void {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.input.register();
    this.cameraController.enableControls();
    this.timer.resume();
    this.ui.show("none");
  }

  private mainMenu(): void {
    if (this.transitionTimer !== null) window.clearTimeout(this.transitionTimer);
    this.transitionTimer = null;
    this.state = "menu";
    this.timer.stop();
    this.input.unregister();
    this.cameraController.disableControls();
    this.player.stopMovementVisual();
    this.sounds.stopAmbient();
    this.letters.startWord("", []);
    this.ui.setContinueAvailable(this.progress.get().nextPhase <= this.activePhases.length);
    this.ui.show("menu");
  }

  private resolvePhases(): readonly PhaseConfig[] {
    const saved = this.progress.get();
    return saved.wordMode === "custom" ? buildCustomPhases(saved.customWords) : phases;
  }

  private refreshWordList(): void {
    this.activePhases = this.resolvePhases();
    const saved = this.progress.get();
    this.ui.setWordList(saved.wordMode, saved.customWords, this.activePhases.length);
    this.ui.setContinueAvailable(saved.nextPhase <= this.activePhases.length);
  }

  private readonly handleEscape = (event: KeyboardEvent): void => {
    if (event.code !== "Escape") return;
    if (this.state === "playing") this.pause();
    else if (this.state === "paused") this.resume();
  };

  private readonly handleResize = (): void => { this.engine.resize(); };

  private readonly handleBeforeUnload = (): void => {
    if (this.transitionTimer !== null) window.clearTimeout(this.transitionTimer);
    this.input.unregister();
    this.sounds.stopAmbient();
    this.cameraController.dispose();
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.handleEscape);
    this.scene.dispose();
    this.engine.dispose();
  };
}
